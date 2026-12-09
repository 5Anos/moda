import type {
  FabricType,
  Language,
  MaterialCompatibilityIssue,
  MaterialCompatibilityReport,
  SessionSourceGarment,
  StretchLevel,
} from '../../types/studio';
import {
  extractPreservableSourceDetails,
  type ConstructionSlotRole,
  type SilhouetteConstructionTemplate,
} from './silhouetteLibrary';
import { summarizeGarmentRecovery } from '../textileRecovery';
import { ensurePanelGeometry, normalizePanelUsability } from '../panelGeometry';

/**
 * PROPRIETARY MODULE 6 — ATELIER REVERIE FABRIC & GARMENT-PANEL COMPATIBILITY ENGINE
 *
 * Deterministic textile-engineering rules engine owned by Atelier Reverie.
 * Evaluates fabric weight/thickness, drape, stretch compatibility, wear/damage zones,
 * and recovered panel widths against a chosen garment construction template,
 * producing concrete role assignments (primary/secondary/accent/trim) and actionable
 * atelier mitigations.
 */

const FABRIC_RIGIDITY_SCORE: Record<FabricType, number> = {
  leather: 96,
  denim: 90,
  wool: 76,
  linen: 64,
  cotton: 58,
  mixed: 52,
  polyester: 46,
  unknown: 48,
  elastane: 28,
  silk: 20,
};

const STRETCH_RANK: Record<StretchLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

export function computeFabricStructureScore(garment: SessionSourceGarment): number {
  const base = FABRIC_RIGIDITY_SCORE[garment.fabricType] ?? 50;
  const thicknessBonus =
    garment.thickness === 'heavy' ? 16 : garment.thickness === 'medium' ? 6 : -8;
  const conditionPenalty =
    garment.condition === 'worn' ? -14 : garment.condition === 'fair' ? -6 : 0;
  return Math.max(10, Math.min(100, base + thicknessBonus + conditionPenalty));
}

export interface AssignedRoleMap {
  primary: SessionSourceGarment;
  secondary: SessionSourceGarment;
  accent: SessionSourceGarment;
  trim: SessionSourceGarment;
  rationales: Record<ConstructionSlotRole, { pt: string; en: string }>;
}

export function assignGarmentsToTemplateRoles(
  garments: SessionSourceGarment[],
  template: SilhouetteConstructionTemplate,
  variationIndex = 0,
): AssignedRoleMap {
  if (garments.length === 0) {
    throw new Error('At least one source garment is required for role assignment.');
  }

  // Prefer garments that actually have usable panels (exclude 100%-unusable garments whenever usable ones exist)
  const usableGarments = garments.filter((g) => {
    const sum = summarizeGarmentRecovery(g.recoveredPanels);
    return sum.fullPanelUsableAreaCm2 > 0 || sum.detailsOnlyUsableAreaCm2 > 0;
  });
  const structuralGarments = garments.filter(
    (g) => summarizeGarmentRecovery(g.recoveredPanels).fullPanelUsableAreaCm2 > 0,
  );
  const workingPool =
    structuralGarments.length > 0
      ? structuralGarments
      : usableGarments.length > 0
        ? usableGarments
        : garments;

  if (workingPool.length === 1) {
    const only = workingPool[0];
    const singleNotePt = `Peça útil da sessão (${only.name}) distribuída pelos painéis compatíveis do molde.`;
    const singleNoteEn = `Usable session garment (${only.name}) distributed across compatible pattern sections.`;
    return {
      primary: only,
      secondary: only,
      accent: only,
      trim: only,
      rationales: {
        primary: { pt: singleNotePt, en: singleNoteEn },
        secondary: { pt: singleNotePt, en: singleNoteEn },
        accent: { pt: singleNotePt, en: singleNoteEn },
        trim: { pt: singleNotePt, en: singleNoteEn },
      },
    };
  }

  // Score each usable garment for suitability as primary structural anchor of this template
  const rankedForPrimary = [...workingPool].sort((a, b) => {
    const scoreOf = (g: SessionSourceGarment): number => {
      let s = 0;
      const struct = computeFabricStructureScore(g);
      const sum = summarizeGarmentRecovery(g.recoveredPanels);
      if (template.drapeProfile === 'structured') {
        s += struct * 0.7;
      } else if (template.drapeProfile === 'fluid') {
        s += (100 - struct) * 0.65;
      } else {
        s += (100 - Math.abs(struct - 58)) * 0.6;
      }
      if (template.preferredFabrics.includes(g.fabricType)) s += 18;
      if (template.cautionFabrics.includes(g.fabricType)) s -= 22;
      if (template.idealThickness.includes(g.thickness)) s += 12;
      // Favor garments with more structural usable area for primary panels
      s += Math.min(25, sum.fullPanelUsableAreaCm2 / 400);
      if (g.condition === 'worn') s -= 18;
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });

  // Ensure genuine differentiation across the 3 archetypes and variation seeds
  let primary: SessionSourceGarment;
  let secondary: SessionSourceGarment;
  let accent: SessionSourceGarment;
  let trim: SessionSourceGarment;

  if (template.archetypeIndex === 0) {
    const shift = 0;
    primary = rankedForPrimary[shift];
    secondary = rankedForPrimary[(shift + 1) % rankedForPrimary.length];
    accent = rankedForPrimary[(shift + 2) % rankedForPrimary.length];
    trim = rankedForPrimary[(shift + 3) % rankedForPrimary.length];
  } else if (template.archetypeIndex === 1) {
    const shift = (1 + variationIndex) % rankedForPrimary.length;
    primary = rankedForPrimary[shift];
    secondary = rankedForPrimary[(shift + rankedForPrimary.length - 1) % rankedForPrimary.length];
    accent = rankedForPrimary[(shift + 1) % rankedForPrimary.length];
    trim = rankedForPrimary[(shift + 2) % rankedForPrimary.length];
  } else {
    const byArea = [...workingPool].sort(
      (a, b) =>
        summarizeGarmentRecovery(b.recoveredPanels).fullPanelUsableAreaCm2 -
        summarizeGarmentRecovery(a.recoveredPanels).fullPanelUsableAreaCm2,
    );
    const shift = variationIndex % byArea.length;
    primary = byArea[shift];
    secondary = byArea[(shift + 1) % byArea.length];
    accent = byArea[(shift + 2) % byArea.length];
    trim = byArea[(shift + 3) % byArea.length];
  }

  return {
    primary,
    secondary,
    accent,
    trim,
    rationales: {
      primary: {
        pt: `Base principal (${primary.fabricType}, ${primary.thickness}) escolhida pela estrutura e área útil estrutural para o perfil ${template.drapeProfile === 'structured' ? 'estruturado' : template.drapeProfile === 'fluid' ? 'fluido' : 'equilibrado'}.`,
        en: `Primary base (${primary.fabricType}, ${primary.thickness}) selected for structure and structural usable area matching the ${template.drapeProfile} profile.`,
      },
      secondary: {
        pt: `Painéis secundários de contraste (${secondary.fabricType}) para movimento, equilíbrio cromático e aproveitamento de área.`,
        en: `Secondary contrast panels (${secondary.fabricType}) providing textural balance, movement, and yield optimization.`,
      },
      accent: {
        pt: `Elementos de destaque (${accent.fabricType}) reservados para lapelas, palas, bolsos ou vistas.`,
        en: `Signature accents (${accent.fabricType}) allocated to lapels, yokes, pockets, or facings.`,
      },
      trim: {
        pt: `Acabamentos e debruns (${trim.fabricType}) aproveitando secções de detalhes ou acabamentos originais.`,
        en: `Trims and bindings (${trim.fabricType}) maximizing details-only cloth sections or original trims.`,
      },
    },
  };
}

/**
 * Evaluates full material-to-silhouette and panel-to-component compatibility.
 */
export function evaluateMaterialCompatibility(params: {
  garments: SessionSourceGarment[];
  template: SilhouetteConstructionTemplate;
  language: Language;
  variationIndex?: number;
}): MaterialCompatibilityReport {
  const { garments, template, language, variationIndex = 0 } = params;
  const isEn = language === 'en';

  if (garments.length === 0) {
    return {
      overallScore: 0,
      grade: 'challenging',
      summaryPt: 'Adicione pelo menos uma peça de origem para avaliar a compatibilidade têxtil.',
      summaryEn: 'Add at least one source garment to evaluate textile compatibility.',
      roleAssignments: [],
      issues: [],
      preservedSourceDetails: [],
    };
  }

  const assigned = assignGarmentsToTemplateRoles(garments, template, variationIndex);
  const issues: MaterialCompatibilityIssue[] = [];
  let score = 92;

  // Rule 1: Primary fabric vs template caution fabrics / drape mismatch
  if (template.cautionFabrics.includes(assigned.primary.fabricType)) {
    score -= 18;
    issues.push({
      severity: 'warning',
      code: 'FABRIC_SILHOUETTE_DRAPE_MISMATCH',
      messagePt: `${assigned.primary.name} (${assigned.primary.fabricType}) tem comportamento diferente do caimento ideal para "${template.namePt}".`,
      messageEn: `${assigned.primary.name} (${assigned.primary.fabricType}) behaves differently from the ideal drape for "${template.nameEn}".`,
      mitigationPt:
        template.drapeProfile === 'fluid'
          ? 'Substitua franzidos por pregas estruturadas ou transfira o tecido firme para o cós/corpete.'
          : 'Aplique entretela termocolante média nos painéis estruturais e reforce as costuras de carga.',
      mitigationEn:
        template.drapeProfile === 'fluid'
          ? 'Replace soft gathers with structured pleats or move the firmer cloth to the bodice/waistband.'
          : 'Fuse medium interfacing to structural panels and reinforce load-bearing seams.',
    });
  }

  // Rule 2: Thickness alignment with silhouette profile
  if (!template.idealThickness.includes(assigned.primary.thickness)) {
    score -= 10;
    issues.push({
      severity: 'info',
      code: 'THICKNESS_ADJUSTMENT',
      messagePt: `Espessura "${assigned.primary.thickness}" de ${assigned.primary.name} exige adaptação de costura para este corte.`,
      messageEn: `"${assigned.primary.thickness}" thickness of ${assigned.primary.name} requires seam adaptation for this cut.`,
      mitigationPt:
        assigned.primary.thickness === 'heavy'
          ? 'Desbaste as margens de costura (grading) e use agulha 100/16 nas uniões espessas.'
          : 'Use fita de reforço nas costuras de ombro/cintura e entretela ligeira nas vistas.',
      mitigationEn:
        assigned.primary.thickness === 'heavy'
          ? 'Grade seam allowances and stitch bulky joins with a heavy-duty 100/16 needle.'
          : 'Stabilize shoulder/waist seams with stay tape and apply lightweight interfacing to facings.',
    });
  }

  // Rule 3: Stretch incompatibility between primary and secondary garments
  const stretchDelta = Math.abs(
    STRETCH_RANK[assigned.primary.stretch] - STRETCH_RANK[assigned.secondary.stretch],
  );
  if (assigned.primary.id !== assigned.secondary.id && stretchDelta >= 2) {
    score -= 15;
    issues.push({
      severity: 'warning',
      code: 'STRETCH_MISMATCH',
      messagePt: `Diferença acentuada de elasticidade entre ${assigned.primary.name} (${assigned.primary.stretch}) e ${assigned.secondary.name} (${assigned.secondary.stretch}).`,
      messageEn: `Significant stretch mismatch between ${assigned.primary.name} (${assigned.primary.stretch}) and ${assigned.secondary.name} (${assigned.secondary.stretch}).`,
      mitigationPt:
        'Estabilize as linhas de união com fita de entretela reta ou reserve o tecido elástico para painéis laterais de conforto.',
      mitigationEn:
        'Stabilize seam joins with straight-grain stay tape or assign the stretch cloth to lateral comfort gussets.',
    });
  }

  // Rule 4: Rigid corset / tailored stress check on high-stretch fabric
  if (
    template.stretchRequirement === 'none' &&
    template.category === 'corset' &&
    STRETCH_RANK[assigned.primary.stretch] >= 2
  ) {
    score -= 22;
    issues.push({
      severity: 'critical',
      code: 'HIGH_STRETCH_IN_RIGID_CORSET',
      messagePt: `O tecido principal (${assigned.primary.name}) possui elasticidade elevada, inadequada para sustentação de espartilho rígido sem forro estrutural.`,
      messageEn: `Primary cloth (${assigned.primary.name}) has high stretch, unsuitable for rigid corset support without a non-stretch structural lining.`,
      mitigationPt:
        'Monte o tecido elástico apenas como camada exterior sobre forro de algodão firme (coutil ou lona) sem elasticidade.',
      mitigationEn:
        'Mount the stretch fabric solely as a fashion overlay bonded/flat-lined over non-stretch coutil or heavy cotton canvas.',
    });
  }

  // Rule 5: Worn or damaged garment placed in a high-load structural role
  const wornPrimary = assigned.primary.condition === 'worn' || Boolean(assigned.primary.visibleDamage.trim());
  if (wornPrimary) {
    score -= 12;
    issues.push({
      severity: 'warning',
      code: 'WEAR_OR_DAMAGE_ZONE',
      messagePt: `${assigned.primary.name} apresenta desgaste ou danos assinalados (${assigned.primary.visibleDamage || 'estado desgastado'}).`,
      messageEn: `${assigned.primary.name} has reported wear or damage (${assigned.primary.visibleDamage || 'worn condition'}).`,
      mitigationPt:
        'Contorne as zonas desgastadas no plano de corte e evite colocar tecido enfraquecido em costuras de tensão (gancho, cintura ou ombros).',
      mitigationEn:
        'Route pattern layout around worn zones and avoid placing weakened cloth on high-tension seams (rise, waist, or shoulders).',
    });
  }

  // Rule 6: Narrow recovered panels (e.g. trouser legs) vs wide structural silhouette
  const maxWidthAcrossGarments = Math.max(
    ...garments.flatMap((g) =>
      g.recoveredPanels
        .filter((p) => {
          const tier = normalizePanelUsability(p);
          return (tier === 'full_panel' || tier === 'partial_use') && p.usableAreaCm2 > 0;
        })
        .map((p) => {
          const geom = ensurePanelGeometry(p);
          return geom.usableSubregions[0]?.maxInscribedRect.widthCm ?? p.widthCm;
        }),
    ).filter((w) => w > 0),
    0,
  );
  if (maxWidthAcrossGarments > 0 && maxWidthAcrossGarments < 28) {
    score -= 6;
    issues.push({
      severity: 'info',
      code: 'NARROW_PANEL_CONSTRUCTION',
      messagePt: `Os painéis recuperados têm largura máxima de ~${Math.round(maxWidthAcrossGarments)} cm, exigindo construção com recortes verticais (princesa ou painéis).`,
      messageEn: `Recovered panels have a maximum width of ~${Math.round(maxWidthAcrossGarments)} cm, calling for vertical paneled or princess-seam construction.`,
      mitigationPt:
        'Divida frentes/costas largas em painéis estreitos pespontados para encaixe limpo sem emendas visíveis improvisadas.',
      mitigationEn:
        'Subdivide wide front/back blocks into intentional topstitched vertical panels for clean nesting.',
    });
  }

  // Positive synergy bonus when mixing complementary structured + fluid fabrics
  if (garments.length >= 2) {
    const scores = garments.map(computeFabricStructureScore);
    const spread = Math.max(...scores) - Math.min(...scores);
    if (spread >= 20 && stretchDelta <= 1) {
      score = Math.min(98, score + 5);
    }
  }

  score = Math.max(35, Math.min(99, Math.round(score)));
  const grade: MaterialCompatibilityReport['grade'] =
    score >= 85 ? 'excellent' : score >= 70 ? 'good' : score >= 55 ? 'caution' : 'challenging';

  const preservedSourceDetails = extractPreservableSourceDetails(garments, language);

  const summaryPt =
    grade === 'excellent'
      ? `Excelente compatibilidade têxtil (${score}/100): ${assigned.primary.name} ancora a estrutura e ${assigned.secondary.name} complementa o contraste.`
      : grade === 'good'
        ? `Boa compatibilidade têxtil (${score}/100) com ${issues.length} nota(s) técnica(s) de construção para acabamento de ateliê.`
        : grade === 'caution'
          ? `Compatibilidade moderada (${score}/100): exequível mediante entretelagem e adaptações de costura indicadas.`
          : `Combinação tecnicamente exigente (${score}/100): requer forro estrutural ou revisão de modelagem em ateliê.`;

  const summaryEn =
    grade === 'excellent'
      ? `Excellent textile compatibility (${score}/100): ${assigned.primary.name} anchors structure while ${assigned.secondary.name} elevates contrast.`
      : grade === 'good'
        ? `Good textile compatibility (${score}/100) with ${issues.length} atelier construction note(s) for clean execution.`
        : grade === 'caution'
          ? `Moderate compatibility (${score}/100): workable with the recommended interfacing and seam stabilizations.`
          : `Technically demanding pairing (${score}/100): requires structural lining or atelier pattern review.`;

  const slots: ConstructionSlotRole[] = ['primary', 'secondary', 'accent', 'trim'];
  const roleAssignments = slots.map((slot) => {
    const g = assigned[slot];
    return {
      slot,
      garmentId: g.id,
      garmentName: g.name,
      fabricType: g.fabricType,
      rationalePt: assigned.rationales[slot].pt,
      rationaleEn: assigned.rationales[slot].en,
    };
  });

  void isEn;

  return {
    overallScore: score,
    grade,
    summaryPt,
    summaryEn,
    roleAssignments,
    issues,
    preservedSourceDetails,
  };
}
