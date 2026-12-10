import type {
  BodyMeasurements,
  DesignBrief,
  FabricAllocation,
  FashionConcept,
  FashionStyle,
  FinalGarmentMeasurements,
  Language,
  PatternPiece,
  SessionSourceGarment,
  StretchLevel,
  TargetGarmentCategory,
} from '../types/studio';
import { AI_RECOMMEND_CUT_ID, getCutsForCategory } from '../data/cutCatalog';
import { estimateTargetGarmentRequirements } from './garmentSizeEstimator';
import { summarizeGarmentRecovery } from './textileRecovery';
import {
  classifyPatternPieceRole,
  ensurePanelGeometry,
  normalizePanelUsability,
} from './panelGeometry';

/**
 * BUILT-IN LOCAL CREATIVE ENGINE (Zero External Models / 100% Browser-Native)
 *
 * Generates genuinely varied, physically grounded circular-fashion proposals
 * using combinatorial pattern architecture, material-role matching, real panel
 * dimension awareness, and rule-based local refinement—running entirely inside
 * the browser without calling external LLM APIs or requiring cloud login.
 */

interface ArchitecturalDirection {
  id: string;
  titlePrefixesPt: string[];
  titlePrefixesEn: string[];
  complexity: FashionConcept['complexity'];
  laborMultiplier: number;
  silhouetteTagPt: string;
  silhouetteTagEn: string;
  panelStrategyPt: string;
  panelStrategyEn: string;
  trimSignaturePt: string[];
  trimSignatureEn: string[];
  constructionApproachPt: string;
  constructionApproachEn: string;
}

const DIRECTIONS: ArchitecturalDirection[] = [
  {
    id: 'sculpted_atelier',
    titlePrefixesPt: ['Escultura', 'Arquitetura', 'Silhueta', 'Nocturne', 'Vértice', 'Monólito'],
    titlePrefixesEn: ['Sculpted', 'Architectural', 'Monolith', 'Nocturne', 'Atelier', 'Contour'],
    complexity: 'couture',
    laborMultiplier: 1.25,
    silhouetteTagPt: 'estrutura escultórica de painéis definidos',
    silhouetteTagEn: 'sculpted architectural paneled structure',
    panelStrategyPt:
      'concentra o tecido mais estruturado na zona central/superior e reserva o tecido mais fluido para contraste e movimento',
    panelStrategyEn:
      'anchors the most structured textile across the core/upper frame while reserving fluid cloth for contrasting movement',
    trimSignaturePt: [
      'pespontos duplos contrastantes e vivo interior limpo',
      'lapela assimétrica entretelada com acabamento manual',
      'recortes princesa com debrum contrastante',
      'bainha escalonada com fita de reforço interior',
    ],
    trimSignatureEn: [
      'contrast twin-needle topstitching with clean enclosed facings',
      'interfaced asymmetric lapel with hand-finished edge',
      'princess seams accented with contrast piping',
      'stepped hemline stabilized with interior facing tape',
    ],
    constructionApproachPt: 'Construção de ateliê com entretela estratégica e costura francesa nos painéis leves.',
    constructionApproachEn: 'Atelier-grade construction with strategic interfacing and French seams on lighter panels.',
  },
  {
    id: 'inverted_tailoring',
    titlePrefixesPt: ['Alfaiataria', 'Soberana', 'Linha', 'Estúdio', 'Prisma', 'Diagonal'],
    titlePrefixesEn: ['Tailored', 'Sovereign', 'Meridian', 'Prism', 'Linear', 'Diagonal'],
    complexity: 'intermediate',
    laborMultiplier: 1.0,
    silhouetteTagPt: 'alfaiataria depurada com bloqueio de cor geométrico',
    silhouetteTagEn: 'clean geometric color-blocked tailoring',
    panelStrategyPt:
      'inverte a hierarquia cromática das peças de origem para criar um bloco de cor equilibrado e minimizar desperdício de corte',
    panelStrategyEn:
      'inverts the color hierarchy of the source garments for balanced color-blocking and higher cutting-yield efficiency',
    trimSignaturePt: [
      'costuras rebatidas limpas e cintura marcada com faixa estruturada',
      'encaixe geométrico nas costas e botões reaproveitados',
      'pinças precisas com bolsos de debrum discretos',
      'acabamento minimalista com vista interior em contraste',
    ],
    trimSignatureEn: [
      'flat-felled seams and a contoured structural waist band',
      'geometric back yoke with salvaged original buttons',
      'tailored darts paired with clean welt pocket accents',
      'minimalist finish with contrast interior facing',
    ],
    constructionApproachPt: 'Alfaiataria contemporânea com costuras rebatidas para máxima durabilidade e baixo desperdício.',
    constructionApproachEn: 'Contemporary tailoring using flat-felled seams for crisp structure and low fabric waste.',
  },
  {
    id: 'modular_hybrid',
    titlePrefixesPt: ['Modular', 'Chiado', 'Híbrida', 'Oficina', 'Trama', 'Mosaico'],
    titlePrefixesEn: ['Modular', 'Hybrid', 'Studio', 'Patchwork', 'Weave', 'Kinetic'],
    complexity: 'simple',
    laborMultiplier: 0.78,
    silhouetteTagPt: 'construção modular inteligente de painéis reaproveitados',
    silhouetteTagEn: 'smart modular upcycled panel construction',
    panelStrategyPt:
      'divide a peça em módulos compactos que encaixam facilmente nos painéis recuperados mais pequenos, ideal para costura acessível',
    panelStrategyEn:
      'breaks the silhouette into compact modular sections that nest effortlessly on smaller recovered panels for approachable sewing',
    trimSignaturePt: [
      'cinto/arnês destacável reaproveitado e bolsos aplicados funcionais',
      'faixa de cintura amovível com presilhas em contraste',
      'painéis laterais de ajuste fácil com pesponto aparente',
      'acabamentos diretos em viés contrastante de fácil execução',
    ],
    trimSignatureEn: [
      'detachable upcycled waist belt and functional patch pockets',
      'removable contrast waist tie with reinforced belt loops',
      'easy-fit side splice panels with exposed topstitching',
      'accessible contrast bias-bound edges throughout',
    ],
    constructionApproachPt: 'Construção modular acessível (DIY friendly) que aproveita secções mais curtas sem exigir moldes curvos complexos.',
    constructionApproachEn: 'Approachable modular (DIY-friendly) build maximizing shorter panels without complex curved drafting.',
  },
];

const STYLE_MOTIFS: Record<
  FashionStyle,
  { pt: string[]; en: string[]; detailPt: string; detailEn: string }
> = {
  rock: {
    pt: ['Rebelde', 'Nocturne', 'Tensão', 'Biker'],
    en: ['Rebel', 'Nocturne', 'Edge', 'Riff'],
    detailPt: 'pespontos metálicos, costuras aparentes e contrastes escuros',
    detailEn: 'bold topstitching, exposed structural seams, and dark contrast accents',
  },
  punk: {
    pt: ['Anarquia', 'Desconstruída', 'Cortada', 'Raw'],
    en: ['Deconstructed', 'Raw', 'Spliced', 'Riot'],
    detailPt: 'costuras exteriores cruas, sobreposições assimétricas e argolas metálicas',
    detailEn: 'raw exterior seams, asymmetric splices, and utilitarian metal hardware',
  },
  gothic: {
    pt: ['Obsidiana', 'Veludo', 'Sombra', 'Catedral'],
    en: ['Obsidian', 'Shadow', 'Cathedral', 'Noir'],
    detailPt: 'linhas verticais dramáticas, cintura espartilhada e volumes sombrios',
    detailEn: 'dramatic vertical lines, cinched waistlines, and sculptural dark drape',
  },
  elegant: {
    pt: ['Galeria', 'Serena', 'Clássica', 'Atelier'],
    en: ['Gallery', 'Serene', 'Sovereign', 'Refined'],
    detailPt: 'proporções equilibradas, acabamentos invisíveis e caimento depurado',
    detailEn: 'balanced proportions, concealed finishes, and poised tailoring',
  },
  luxury: {
    pt: ['Alta-Costura', 'Imperial', 'Maison', 'Ouro'],
    en: ['Couture', 'Maison', 'Regal', 'Reserve'],
    detailPt: 'entretelagem estruturada, forro limpo e detalhes manuais de alta-costura',
    detailEn: 'structured interfacing, clean lining transitions, and couture hand-finishing',
  },
  party: {
    pt: ['Soirée', 'Noite', 'Gala', 'Brilho'],
    en: ['Soirée', 'Midnight', 'Gala', 'Starlight'],
    detailPt: 'decote marcante, cintura esculpida e movimento teatral na bainha',
    detailEn: 'statement neckline, sculpted waist, and dramatic hemline movement',
  },
  vintage: {
    pt: ['Arquivo', 'Retro', 'Herança', '1970'],
    en: ['Archive', 'Heritage', 'Retro', 'Heirloom'],
    detailPt: 'recortes de arquivo, botões recuperados e cintura clássica marcada',
    detailEn: 'archive seaming, salvaged original buttons, and classic waist shaping',
  },
  bohemian: {
    pt: ['Nómada', 'Terra', 'Solta', 'Brisa'],
    en: ['Nomad', 'Solstice', 'Breeze', 'Artisan'],
    detailPt: 'painéis fluidos em camadas, franzidos suaves e texturas orgânicas',
    detailEn: 'fluid tiered panels, soft gathers, and layered organic textures',
  },
  minimalist: {
    pt: ['Pura', 'Forma', 'Zero', 'Essência'],
    en: ['Pure', 'Form', 'Monochrome', 'Essence'],
    detailPt: 'cortes retos arquitetónicos, costuras limpas e ausência de excessos',
    detailEn: 'clean architectural seams, pared-back geometry, and zero visual clutter',
  },
  casual: {
    pt: ['Diária', 'Urbana', 'Leve', 'Fácil'],
    en: ['Everyday', 'Ease', 'Relaxed', 'Daywear'],
    detailPt: 'bolsos práticos, folga confortável e construção resistente ao uso diário',
    detailEn: 'practical pockets, comfortable wearing ease, and durable everyday seams',
  },
  streetwear: {
    pt: ['Rua', 'Cargo', 'Bloco', 'Metrópole'],
    en: ['Street', 'Utility', 'Block', 'Metro'],
    detailPt: 'blocos de cor marcantes, bolsos utilitários e proporções descontraídas',
    detailEn: 'bold color-blocking, utilitarian pocket panels, and relaxed volume',
  },
  avant_garde: {
    pt: ['Vértice', 'Oblíqua', 'Escultural', 'Prisma'],
    en: ['Vertex', 'Oblique', 'Kinetic', 'Form'],
    detailPt: 'recortes diagonais inesperados, volumes assimétricos e sobreposições arquitetónicas',
    detailEn: 'unexpected diagonal seaming, asymmetric volume, and sculptural overlays',
  },
  romantic: {
    pt: ['Pétala', 'Suave', 'Sonho', 'Lírica'],
    en: ['Petal', 'Lyric', 'Soft', 'Reverie'],
    detailPt: 'franzidos delicados, silhueta fluida e cintura envolvente',
    detailEn: 'delicate gathering, fluid movement, and gently sculpted waist ties',
  },
  futuristic: {
    pt: ['Vetor', 'Neo', 'Modular', 'Horizonte'],
    en: ['Vector', 'Neo', 'Apex', 'Horizon'],
    detailPt: 'painéis geométricos angulares, linhas gráficas e construção modular',
    detailEn: 'angular geometric paneling, graphic seamlines, and modular construction',
  },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], idx: number): T {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

function structureScore(g: SessionSourceGarment): number {
  const fabricWeight: Record<string, number> = {
    leather: 95,
    denim: 90,
    wool: 78,
    linen: 62,
    cotton: 58,
    mixed: 52,
    polyester: 46,
    unknown: 45,
    elastane: 35,
    silk: 25,
  };
  const thickBonus = g.thickness === 'heavy' ? 18 : g.thickness === 'medium' ? 8 : 0;
  return (fabricWeight[g.fabricType] ?? 50) + thickBonus;
}

function getLengthFactor(length: DesignBrief['length']): number {
  switch (length) {
    case 'cropped':
      return 0.72;
    case 'mini':
      return 0.78;
    case 'standard':
      return 0.94;
    case 'midi':
      return 1.05;
    case 'maxi':
      return 1.22;
    default:
      return 1.0;
  }
}

function getEaseScale(fit: DesignBrief['fit']): number {
  switch (fit) {
    case 'fitted':
      return 0.92;
    case 'tailored':
      return 1.0;
    case 'structured':
      return 1.04;
    case 'asymmetrical':
      return 1.06;
    case 'relaxed':
      return 1.14;
    default:
      return 1.0;
  }
}

function clampDim(val: number, minCm: number, maxCm: number): number {
  return Math.round(Math.min(maxCm, Math.max(minCm, val)));
}

function maxPanelFitForGarment(
  g: SessionSourceGarment,
  fallbackW: number,
  fallbackH: number,
): { maxW: number; maxH: number } {
  if (!g.recoveredPanels || g.recoveredPanels.length === 0) {
    return { maxW: fallbackW, maxH: fallbackH };
  }
  const structuralPanels = g.recoveredPanels.filter((p) => {
    const tier = normalizePanelUsability(p);
    return (tier === 'full_panel' || tier === 'partial_use') && p.usableAreaCm2 > 0;
  });
  const pool = structuralPanels.length > 0 ? structuralPanels : g.recoveredPanels.filter((p) => normalizePanelUsability(p) !== 'unusable');
  if (pool.length === 0) {
    return { maxW: fallbackW, maxH: fallbackH };
  }

  let maxW = 0;
  let maxH = 0;
  for (const p of pool) {
    const geom = ensurePanelGeometry(p);
    const sub = geom.usableSubregions[0];
    if (sub) {
      maxW = Math.max(maxW, Math.round(sub.maxInscribedRect.widthCm));
      maxH = Math.max(maxH, Math.round(sub.maxInscribedRect.heightCm));
    } else {
      maxW = Math.max(maxW, p.widthCm);
      maxH = Math.max(maxH, p.lengthCm);
    }
  }
  return {
    maxW: maxW > 0 ? maxW : fallbackW,
    maxH: maxH > 0 ? maxH : fallbackH,
  };
}

interface RoleGarments {
  primary: SessionSourceGarment;
  secondary: SessionSourceGarment;
  accent: SessionSourceGarment;
  trim: SessionSourceGarment;
}

function assignRoles(
  garments: SessionSourceGarment[],
  proposalIndex: number,
  variationIndex: number,
): RoleGarments {
  const usableGarments = garments.filter(
    (g) => summarizeGarmentRecovery(g.recoveredPanels).fullPanelUsableAreaCm2 > 0,
  );
  const working = usableGarments.length > 0 ? usableGarments : garments;

  const sortedByStructure = [...working].sort((a, b) => structureScore(b) - structureScore(a));
  const sortedByArea = [...working].sort(
    (a, b) =>
      summarizeGarmentRecovery(b.recoveredPanels).fullPanelUsableAreaCm2 -
      summarizeGarmentRecovery(a.recoveredPanels).fullPanelUsableAreaCm2,
  );

  if (working.length === 1) {
    const only = working[0];
    return { primary: only, secondary: only, accent: only, trim: only };
  }

  // Rotate primary/secondary/accent across proposals AND variation seeds so every click creates fresh fabric combinations
  const offset = (proposalIndex + variationIndex) % working.length;
  const pool =
    proposalIndex === 0
      ? sortedByStructure
      : proposalIndex === 1
        ? sortedByArea
        : [...sortedByArea].reverse();

  const primary = pool[offset % pool.length];
  const secondary = pool[(offset + 1) % pool.length];
  const accent = pool[(offset + 2) % pool.length];
  const trim = pool[(offset + 3) % pool.length];

  return { primary, secondary, accent, trim };
}

function buildPatternPiecesForCategory(params: {
  category: TargetGarmentCategory;
  cutId: string;
  roles: RoleGarments;
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  proposalIndex: number;
  variationIndex: number;
  language: Language;
}): PatternPiece[] {
  const {
    category,
    roles,
    brief,
    bodyMeasurements,
    finalGarmentMeasurements,
    proposalIndex,
    variationIndex,
    language,
  } = params;
  const isEn = language === 'en';
  const lenFactor = getLengthFactor(brief.length);
  const ease = getEaseScale(brief.fit);

  // Derive target dimensions independently from target commercial size + targetFit + optional personal body measurements
  const targetReq = estimateTargetGarmentRequirements({
    targetCategory: category,
    targetSize: brief.targetSize ?? 'M',
    profileId: brief.targetSizingProfile ?? 'womenswear',
    fit: brief.targetFit ?? 'regular',
    length: brief.length,
    bodyMeasurements,
  });

  const bustHalf = clampDim(
    ((finalGarmentMeasurements?.targetBustOrChestCm ?? targetReq.finishedBustOrChestCm) / 2) *
      (brief.fit === 'fitted' ? 0.96 : brief.fit === 'relaxed' ? 1.05 : 1.0),
    36,
    68,
  );
  const hipHalf = clampDim(
    ((finalGarmentMeasurements?.targetHipCm ?? targetReq.finishedHipsCm) / 2) *
      (brief.fit === 'fitted' ? 0.96 : brief.fit === 'relaxed' ? 1.05 : 1.0),
    40,
    72,
  );
  const quarterBust = clampDim(bustHalf / 2, 17, 34);
  const quarterHip = clampDim(hipHalf / 2, 19, 36);
  void ease;

  const wantsSleeves =
    Boolean(brief.sleeveType?.trim()) &&
    !/sem manga|sleeveless|alça|strapless|cabresto/i.test(brief.sleeveType);

  const mkPiece = (
    suffix: string,
    namePt: string,
    nameEn: string,
    qty: number,
    widthCm: number,
    heightCm: number,
    garment: SessionSourceGarment,
    grainLocked = true,
    stretchRequired: StretchLevel = 'none',
  ): PatternPiece => {
    const seamAllowanceCm = 1.5;
    // Honest engineering rule: NEVER silently shrink a target pattern piece's length or width
    // to fake fit onto an undersized source panel! Keep true target garment dimensions so
    // the 2D optimizer evaluates real geometric feasibility honestly.
    const finalQty = qty;
    const finalW = clampDim(widthCm, 4, 66);
    const finalH = clampDim(heightCm, 4, 96);
    void maxPanelFitForGarment;

    const pieceName = isEn ? nameEn : namePt;
    const role = classifyPatternPieceRole({
      id: suffix,
      name: pieceName,
      widthCm: finalW,
      heightCm: finalH,
    });

    return {
      id: `local-${proposalIndex + 1}-${variationIndex}-${suffix}`,
      name: pieceName,
      quantity: finalQty,
      widthCm: finalW,
      heightCm: finalH,
      seamAllowanceCm,
      requiredMaterial: garment.fabricType,
      sourceGarmentId: garment.id,
      sourceGarmentName: garment.name,
      grainLocked,
      stretchRequired,
      componentRole: role,
    };
  };

  const skirtHeight = clampDim(
    (finalGarmentMeasurements?.targetLengthCm
      ? finalGarmentMeasurements.targetLengthCm * 0.62
      : 60 * lenFactor) +
      (proposalIndex === 0 ? 4 : proposalIndex === 2 ? -6 : 0),
    34,
    88,
  );
  const bodiceHeight = clampDim(36 + (proposalIndex === 1 ? 3 : 0), 26, 46);
  const sleeveLen = clampDim(finalGarmentMeasurements?.targetSleeveLengthCm ?? (proposalIndex === 2 ? 26 : 56), 20, 64);

  const pieces: PatternPiece[] = [];

  switch (category) {
    case 'dress': {
      pieces.push(
        mkPiece('bodice-f', 'Painel Corpete Frente', 'Front Bodice Panel', 2, quarterBust * 0.72, bodiceHeight, roles.primary, true),
        mkPiece('bodice-b', 'Painel Corpete Costas', 'Back Bodice Panel', 2, quarterBust * 0.74, bodiceHeight - 2, roles.primary, true),
        mkPiece('skirt-f', 'Painel Saia Frente', 'Front Skirt Panel', proposalIndex === 2 ? 2 : 1, proposalIndex === 2 ? quarterHip * 1.05 : Math.min(50, hipHalf * 0.96), skirtHeight, roles.secondary, true),
        mkPiece('skirt-b', 'Painel Saia Costas', 'Back Skirt Panel', proposalIndex === 2 ? 2 : 1, proposalIndex === 2 ? quarterHip * 1.05 : Math.min(50, hipHalf * 0.96), skirtHeight + 2, roles.secondary, true),
        mkPiece('accent', 'Lapela / Vista Contrastante', 'Contrast Lapel / Facing', 2, 14 + proposalIndex * 2, 32, roles.accent, false),
      );
      if (proposalIndex === 0 || (variationIndex % 2 === 1)) {
        pieces.push(mkPiece('waist-band', 'Faixa de Cintura Estruturada', 'Structured Waist Band', 1, 38, 9, roles.trim, false));
      }
      if (wantsSleeves) {
        pieces.push(mkPiece('sleeve', 'Manga Ajustada', 'Tailored Sleeve', 2, 30, sleeveLen, roles.accent, true));
      }
      break;
    }
    case 'skirt': {
      const targetLen = clampDim(finalGarmentMeasurements?.targetLengthCm ?? 62 * lenFactor, 36, 94);
      const panelCount = proposalIndex === 2 ? 3 : 2;
      pieces.push(
        mkPiece('waistband', 'Cós Estruturado', 'Structured Waistband', 2, clampDim(quarterHip * 1.5, 30, 46), 10, roles.primary, false),
        mkPiece('front-panel', 'Painel Frontal da Saia', 'Front Skirt Panel', panelCount, clampDim((hipHalf / panelCount) + 6, 16, 44), targetLen, roles.secondary, true),
        mkPiece('back-panel', 'Painel Traseiro da Saia', 'Back Skirt Panel', 2, clampDim(quarterHip + 2, 18, 42), targetLen + 2, roles.primary, true),
        mkPiece('contrast-godet', 'Recorte / Fole Contrastante', 'Contrast Insert / Godet', 2, 14, clampDim(targetLen * 0.72, 24, 62), roles.accent, false),
        mkPiece('pocket-facing', 'Forro de Bolso / Acabamento', 'Pocket / Facing Trim', 2, 15, 20, roles.trim, false),
      );
      break;
    }
    case 'trousers': {
      const legLen = clampDim(finalGarmentMeasurements?.targetInseamCm ? finalGarmentMeasurements.targetInseamCm + 24 : 92 * lenFactor, 62, 102);
      const legW = clampDim(quarterHip * (proposalIndex === 1 ? 1.15 : 0.98), 22, 36);
      pieces.push(
        mkPiece('leg-f', 'Perna Frente', 'Front Trouser Leg', 2, legW, Math.min(legLen, 72), roles.primary, true),
        mkPiece('leg-b', 'Perna Costas', 'Back Trouser Leg', 2, legW + 3, Math.min(legLen + 2, 74), roles.primary, true),
        mkPiece('lower-splice', 'Extensão Inferior Contrastante', 'Lower Leg Contrast Splice', 2, legW, clampDim(legLen * 0.34, 20, 38), roles.secondary, true),
        mkPiece('waistband', 'Cós com Presilhas', 'Waistband & Loops', 2, 40, 10, roles.accent, false),
        mkPiece('pockets', 'Bolsos Laterais', 'Side Pocket Bags', 2, 17, 24, roles.trim, false),
      );
      break;
    }
    case 'jacket':
    case 'coat': {
      const baseLen =
        finalGarmentMeasurements?.targetLengthCm ?? (category === 'coat' ? 88 * lenFactor : 56 * lenFactor);
      if (proposalIndex === 0) {
        // Proposal 1: Structured tailored full-panel jacket/coat
        const bodyLen = clampDim(baseLen, 42, 96);
        pieces.push(
          mkPiece('front', 'Frente Estruturada', 'Structured Front Panel', 2, quarterBust + 2, bodyLen, roles.primary, true),
          mkPiece('back', 'Costas com Recorte Central', 'Center-Seam Back Panel', 2, quarterBust + 1, bodyLen, roles.primary, true),
          mkPiece('sleeve', 'Manga Duas Folhas', 'Two-Piece Sleeve', 2, 32, sleeveLen, roles.secondary, true),
          mkPiece('lapel', 'Gola & Lapela Entretelada', 'Interfaced Collar & Lapel', 2, 16, 36, roles.accent, false),
          mkPiece('welt', 'Bolsos / Punhos Contrastantes', 'Contrast Pocket & Cuff Trim', 2, 18, 14, roles.trim, false),
        );
      } else if (proposalIndex === 1) {
        // Proposal 2: Color-blocked / paneled workwear or duster jacket/coat with yoke & lower splice
        const bodyLen = clampDim(baseLen * 0.96, 40, 92);
        const upperLen = clampDim(bodyLen * 0.48, 22, 46);
        const lowerLen = clampDim(bodyLen - upperLen, 20, 48);
        pieces.push(
          mkPiece('front-upper', 'Frente Superior Estruturada', 'Upper Front Panel', 2, quarterBust + 2, upperLen, roles.primary, true),
          mkPiece('front-lower', 'Frente Inferior Contrastante', 'Lower Contrast Front', 2, quarterBust + 2, lowerLen, roles.secondary, true),
          mkPiece('back-yoke', 'Pala Superior das Costas', 'Upper Back Yoke', 1, Math.min(46, bustHalf * 0.92), 18, roles.accent, false),
          mkPiece('back-lower', 'Costas Inferiores em Painéis', 'Lower Back Panels', 2, quarterBust + 1, clampDim(bodyLen - 16, 26, 76), roles.primary, true),
          mkPiece('sleeve', 'Manga em Bloco de Contraste', 'Contrast Block Sleeve', 2, 31, clampDim(sleeveLen * 0.96, 28, 60), roles.secondary, true),
          mkPiece('pockets', 'Bolsos Utilitários Aplicados', 'Utility Patch Pockets', 2, 16, 18, roles.trim, false),
        );
      } else {
        // Proposal 3: Compact cropped/modular paneled jacket/coat (narrower vertical strips & 3/4 sleeves)
        const croppedLen = clampDim(category === 'coat' ? baseLen * 0.78 : baseLen * 0.82, 36, 76);
        const stripW = clampDim((quarterBust + 2) * 0.56, 14, 24);
        pieces.push(
          mkPiece('front-center', 'Frente Central Modular', 'Modular Center Front', 2, stripW, croppedLen, roles.primary, true),
          mkPiece('front-side', 'Frente Lateral Recorte Princesa', 'Princess Side Front', 2, stripW, croppedLen - 2, roles.secondary, true),
          mkPiece('back-strips', 'Costas em Painéis Verticais', 'Vertical Paneled Back', 2, clampDim(quarterBust * 0.88, 16, 28), croppedLen, roles.primary, true),
          mkPiece('sleeve-34', 'Manga 3/4 Modular', 'Modular 3/4 Sleeve', 2, 28, clampDim(sleeveLen * 0.74, 24, 46), roles.secondary, true),
          mkPiece('facing', 'Vistas Frontais & Viés', 'Front Facings & Binding', 2, 11, clampDim(croppedLen * 0.75, 22, 54), roles.accent, false),
        );
      }
      break;
    }
    case 'shirt':
    case 'blouse': {
      const topLen = clampDim(finalGarmentMeasurements?.targetLengthCm ?? 60 * lenFactor, 40, 76);
      pieces.push(
        mkPiece('front', 'Frente com Carcela', 'Front Placket Panel', 2, quarterBust + 1, topLen, roles.primary, true),
        mkPiece('back', 'Costas', 'Back Panel', 1, Math.min(50, bustHalf), topLen - 8, roles.secondary, true),
        mkPiece('yoke', 'Pala de Ombros (Encaixe)', 'Shoulder Yoke', 2, Math.min(44, bustHalf * 0.88), 14, roles.accent, false),
        mkPiece('collar', 'Colarinho / Decote', 'Collar / Neckband', 2, 38, 9, roles.trim, false),
      );
      if (wantsSleeves || category === 'shirt') {
        pieces.push(mkPiece('sleeve', 'Manga com Punho', 'Sleeve with Cuff', 2, 30, clampDim(sleeveLen, 24, 58), roles.secondary, true));
      }
      break;
    }
    case 'corset': {
      const corsetLen = clampDim(finalGarmentMeasurements?.targetLengthCm ?? 34 * lenFactor, 24, 44);
      pieces.push(
        mkPiece('cf', 'Painel Central Frente', 'Center Front Panel', 2, 12, corsetLen, roles.primary, true),
        mkPiece('sf', 'Painel Lateral Frente', 'Side Front Panel', 2, 13, corsetLen - 2, roles.secondary, true),
        mkPiece('sb', 'Painel Lateral Costas', 'Side Back Panel', 2, 13, corsetLen - 3, roles.primary, true),
        mkPiece('cb', 'Painel Central Costas (Ilhoses)', 'Center Back Lacing Panel', 2, 12, corsetLen - 2, roles.accent, true),
        mkPiece('binding', 'Viés & Canais de Barbatana', 'Boning Channels & Binding', 2, 34, 6, roles.trim, false),
      );
      break;
    }
    case 'two_piece': {
      const topLen = clampDim(38 * lenFactor, 28, 48);
      const bottomLen = clampDim(58 * lenFactor, 38, 78);
      pieces.push(
        mkPiece('top-f', 'Top / Colete Frente', 'Structured Top Front', 2, quarterBust * 0.85, topLen, roles.primary, true),
        mkPiece('top-b', 'Top / Colete Costas', 'Structured Top Back', 2, quarterBust * 0.85, topLen - 2, roles.primary, true),
        mkPiece('bot-f', 'Peça Inferior Frente', 'Coordinated Lower Front', 2, quarterHip, bottomLen, roles.secondary, true),
        mkPiece('bot-b', 'Peça Inferior Costas', 'Coordinated Lower Back', 2, quarterHip, bottomLen + 2, roles.secondary, true),
        mkPiece('belt-trim', 'Cós & Detalhes Coordenados', 'Coordinated Waist & Trim', 2, 36, 9, roles.accent, false),
      );
      break;
    }
    case 'top':
    default: {
      const topLen = clampDim(finalGarmentMeasurements?.targetLengthCm ?? 46 * lenFactor, 30, 64);
      pieces.push(
        mkPiece('front', 'Painel Frontal Principal', 'Primary Front Panel', 2, quarterBust * 0.9, topLen, roles.primary, true),
        mkPiece('back', 'Painel Costas', 'Back Panel', 2, quarterBust * 0.9, topLen - 2, roles.secondary, true),
        mkPiece('facing', 'Vistas de Decote e Cavas', 'Neckline & Armhole Facings', 2, 16, 8, roles.accent, false),
        mkPiece('strap-trim', 'Alças / Detalhe Contrastante', 'Straps / Contrast Trim', 2, 32, 6, roles.trim, false),
      );
      if (wantsSleeves) {
        pieces.push(mkPiece('sleeve', 'Manga Escultural', 'Sculptural Sleeve', 2, 28, clampDim(sleeveLen, 22, 54), roles.accent, true));
      }
      break;
    }
  }

  return pieces;
}

function buildAllocationsFromPieces(
  pieces: PatternPiece[],
  garments: SessionSourceGarment[],
  language: Language,
): FabricAllocation[] {
  const isEn = language === 'en';
  const byGarment = new Map<string, { garment: SessionSourceGarment; area: number; names: string[] }>();

  for (const piece of pieces) {
    const g = garments.find((item) => item.id === piece.sourceGarmentId) ?? garments[0];
    const w = piece.widthCm ?? 0;
    const h = piece.heightCm ?? 0;
    const sa = piece.seamAllowanceCm ?? 1.5;
    const area = w > 0 && h > 0 ? Math.round((w + sa * 2) * (h + sa * 2) * piece.quantity) : 0;
    const existing = byGarment.get(g.id);
    if (existing) {
      existing.area += area;
      if (!existing.names.includes(piece.name)) existing.names.push(piece.name);
    } else {
      byGarment.set(g.id, { garment: g, area, names: [piece.name] });
    }
  }

  return Array.from(byGarment.values()).map(({ garment, area, names }, idx) => ({
    garmentId: garment.id,
    garmentName: garment.name,
    fabricType: garment.fabricType,
    colorHex: garment.mainColorHex,
    sectionsUsed: garment.recoveredPanels
      .filter((p) => normalizePanelUsability(p) !== 'unusable')
      .slice(0, 3)
      .map((p) => p.name),
    roleInDesign:
      idx === 0
        ? isEn
          ? `Primary structural base (${names.slice(0, 2).join(', ')})`
          : `Base estrutural principal (${names.slice(0, 2).join(', ')})`
        : isEn
          ? `Contrasting architectural panels (${names.slice(0, 2).join(', ')})`
          : `Painéis contrastantes de destaque (${names.slice(0, 2).join(', ')})`,
    estimatedAreaCm2: area,
  }));
}

export function generateLocalCreativeProposals(params: {
  garments: SessionSourceGarment[];
  brief: DesignBrief;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  language: Language;
  variationIndex?: number;
  blueprints?: Array<{
    effectiveCategory?: TargetGarmentCategory;
    adaptedFromCategory?: TargetGarmentCategory;
    adaptationNoticePt?: string;
    adaptationNoticeEn?: string;
    extraAdditionalMaterialsPt?: string[];
    extraAdditionalMaterialsEn?: string[];
    targetCutId: string;
    targetCutLabel: string;
    focusStyle: FashionStyle;
    template: {
      seamArchitecturePt: string;
      seamArchitectureEn: string;
      closureSpecPt: string;
      closureSpecEn: string;
      complexity: FashionConcept['complexity'];
      silhouetteProfilePt: string;
      silhouetteProfileEn: string;
    };
    compatibility: {
      roleAssignments: Array<{ slot: 'primary' | 'secondary' | 'accent' | 'trim'; garmentId: string }>;
      issues: Array<{ mitigationPt: string; mitigationEn: string }>;
    };
    preservedSourceDetails: string[];
  }>;
}): FashionConcept[] {
  const {
    garments,
    brief,
    bodyMeasurements,
    finalGarmentMeasurements,
    language,
    variationIndex = 0,
    blueprints,
  } = params;

  if (garments.length === 0) return [];
  const isEn = language === 'en';
  const seedBase = hashString(
    `${brief.targetCategory}|${brief.targetCutId}|${brief.styles.join(',')}|${brief.length}|${brief.fit}|${brief.dreamDescription}|${garments.map((g) => g.id).join(',')}`,
  );

  const primaryStyles: FashionStyle[] =
    brief.styles.length > 0 ? brief.styles : ['minimalist', 'elegant', 'avant_garde'];

  return DIRECTIONS.map((dir, idx) => {
    const bp = blueprints?.[idx];
    // MANDATORY RULE: Always preserve the customer's requested category across all 3 proposals.
    const effectiveCategory: TargetGarmentCategory = brief.targetCategory;
    const categoryCuts = getCutsForCategory(effectiveCategory);

    let cut = pick(categoryCuts, seedBase + variationIndex * 2 + idx);
    if (bp) {
      const matched = categoryCuts.find((c) => c.id === bp.targetCutId);
      if (matched) cut = matched;
    } else if (brief.targetCutId !== AI_RECOMMEND_CUT_ID && idx === 0) {
      cut = categoryCuts.find((c) => c.id === brief.targetCutId) ?? cut;
    }

    const cutLabel = bp?.targetCutLabel || (isEn ? cut.labelEn : cut.labelPt);
    const styleForProposal =
      bp?.focusStyle ??
      primaryStyles[idx % primaryStyles.length] ??
      pick(['minimalist', 'elegant', 'avant_garde'] as FashionStyle[], idx + variationIndex);
    const motif = STYLE_MOTIFS[styleForProposal] ?? STYLE_MOTIFS.minimalist;

    // Resolve garment roles from proprietary compatibility blueprint when available
    const fallbackRoles = assignRoles(garments, idx, variationIndex);
    const findRoleGarment = (
      slot: 'primary' | 'secondary' | 'accent' | 'trim',
      fallback: SessionSourceGarment,
    ): SessionSourceGarment => {
      const assignedId = bp?.compatibility.roleAssignments.find((r) => r.slot === slot)?.garmentId;
      return (assignedId ? garments.find((g) => g.id === assignedId) : undefined) ?? fallback;
    };
    const roles: RoleGarments = bp
      ? {
          primary: findRoleGarment('primary', fallbackRoles.primary),
          secondary: findRoleGarment('secondary', fallbackRoles.secondary),
          accent: findRoleGarment('accent', fallbackRoles.accent),
          trim: findRoleGarment('trim', fallbackRoles.trim),
        }
      : fallbackRoles;

    const prefix = pick(
      isEn ? dir.titlePrefixesEn : dir.titlePrefixesPt,
      seedBase + variationIndex + idx * 2,
    );
    const motifWord = pick(isEn ? motif.en : motif.pt, seedBase + variationIndex * 3 + idx);
    const trimSignature = pick(
      isEn ? dir.trimSignatureEn : dir.trimSignaturePt,
      seedBase + variationIndex + idx,
    );

    const effectiveBrief: DesignBrief =
      effectiveCategory === brief.targetCategory
        ? brief
        : {
            ...brief,
            targetCategory: effectiveCategory,
            length: 'standard',
          };

    const pieces = buildPatternPiecesForCategory({
      category: effectiveCategory,
      cutId: cut.id,
      roles,
      brief: effectiveBrief,
      bodyMeasurements,
      finalGarmentMeasurements:
        effectiveCategory === brief.targetCategory ? finalGarmentMeasurements : undefined,
      proposalIndex: idx,
      variationIndex,
      language,
    });

    const allocations = buildAllocationsFromPieces(pieces, garments, language);
    const paletteHexes = Array.from(
      new Set([
        roles.primary.mainColorHex,
        roles.secondary.mainColorHex,
        roles.accent.mainColorHex,
        roles.trim.mainColorHex,
      ]),
    ).slice(0, 4);

    const baseHours =
      effectiveCategory === 'coat'
        ? 7.5
        : effectiveCategory === 'jacket' || effectiveCategory === 'two_piece'
          ? 6.5
          : effectiveCategory === 'dress' || effectiveCategory === 'corset'
            ? 5.5
            : 4.0;
    const estimatedLaborHours = Math.round(baseHours * dir.laborMultiplier * 2) / 2;

    const dreamText = (brief.dreamDescription ?? '').trim();
    const dreamEcho = dreamText
      ? isEn
        ? ` Tailored to your note: "${dreamText.slice(0, 120)}".`
        : ` Adaptado à sua descrição: "${dreamText.slice(0, 120)}".`
      : '';

    const necklineClean = (brief.neckline ?? '').trim();
    const necklineText = necklineClean
      ? isEn
        ? ` Features ${necklineClean.toLowerCase()}`
        : ` Integra ${necklineClean.toLowerCase()}`
      : '';

    const decorativeClean = (brief.decorativeDetails ?? '').trim();
    const decorativeText = decorativeClean
      ? isEn
        ? ` finished with ${decorativeClean.toLowerCase()}`
        : ` finalizado com ${decorativeClean.toLowerCase()}`
      : '';

    const preservedHint =
      bp?.preservedSourceDetails && bp.preservedSourceDetails.length > 0
        ? isEn
          ? ` Preserves ${bp.preservedSourceDetails.slice(0, 2).join('; ')}.`
          : ` Preserva ${bp.preservedSourceDetails.slice(0, 2).join('; ')}.`
        : '';

    const description = isEn
      ? `${prefix} ${motifWord} interpretation of ${cutLabel}: ${dir.panelStrategyEn}, combining ${roles.primary.name} with ${roles.secondary.name}.${necklineText}${decorativeText}. Highlighted by ${trimSignature} and ${motif.detailEn}.${preservedHint}${dreamEcho}`
      : `Interpretação ${prefix} ${motifWord} do corte ${cutLabel}: ${dir.panelStrategyPt}, combinando ${roles.primary.name} com ${roles.secondary.name}.${necklineText}${decorativeText}. Destaca-se por ${trimSignature} e ${motif.detailPt}.${preservedHint}${dreamEcho}`;

    const name = `${prefix} ${motifWord} · ${cutLabel}`;

    const baseAdditionalMaterials = isEn
      ? [
          idx === 0 ? 'Medium fusible interfacing (0.4 m)' : 'Lightweight stay tape (1 m)',
          bp
            ? bp.template.closureSpecEn
            : effectiveCategory === 'corset'
              ? 'Spiral steel boning & lacing grommets'
              : effectiveCategory === 'jacket' || effectiveCategory === 'coat'
                ? 'Matching recycled buttons & lining remnant'
                : 'Concealed zipper (35–40 cm) + matching thread',
        ]
      : [
          idx === 0 ? 'Entretela termocolante média (0,4 m)' : 'Fita de reforço de costuras (1 m)',
          bp
            ? bp.template.closureSpecPt
            : effectiveCategory === 'corset'
              ? 'Barbatanas flexíveis e ilhoses para atacador'
              : effectiveCategory === 'jacket' || effectiveCategory === 'coat'
                ? 'Botões reaproveitados e retalho de forro'
                : 'Fecho invisível (35–40 cm) + linha resistente',
        ];

    const extraMaterials = isEn
      ? (bp?.extraAdditionalMaterialsEn ?? [])
      : (bp?.extraAdditionalMaterialsPt ?? []);
    const additionalMaterials = [...extraMaterials, ...baseAdditionalMaterials];

    const cuttingInstructions = isEn
      ? [
          `Disassemble ${roles.primary.name} along main seams and press panels flat before laying out ${pieces[0]?.name ?? 'main panels'}.`,
          `Cut ${roles.secondary.name} along straight grain for ${pieces[2]?.name ?? 'secondary panels'}, avoiding any worn hems.`,
          `Use remaining cuts from ${roles.accent.name} for ${trimSignature}.`,
        ]
      : [
          `Desmanche ${roles.primary.name} pelas costuras principais e passe a ferro antes de marcar ${pieces[0]?.name ?? 'os painéis principais'}.`,
          `Corte ${roles.secondary.name} a fio direito para ${pieces[2]?.name ?? 'os painéis secundários'}, contornando zonas desgastadas.`,
          `Aproveite as sobras de ${roles.accent.name} para ${trimSignature}.`,
        ];

    const compatibilityMitigationStep =
      bp?.compatibility.issues[0]
        ? isEn
          ? `05. Material compatibility check: ${bp.compatibility.issues[0].mitigationEn}`
          : `05. Adaptação têxtil: ${bp.compatibility.issues[0].mitigationPt}`
        : null;

    const sewingSequence = [
      ...(isEn
        ? [
            `01. Stabilize primary ${roles.primary.fabricType} panels (${pieces[0]?.name ?? 'core'}) and join with 1.5 cm seam allowances.`,
            `02. Attach contrasting ${roles.secondary.name} sections (${bp ? bp.template.seamArchitectureEn : 'press seams open cleanly'}).`,
            `03. Finish ${brief.neckline.trim() || 'neckline/waistline'} using ${roles.accent.name} facing and apply ${trimSignature}.`,
            `04. Install closures (${bp ? bp.template.closureSpecEn : 'zipper or buttons'}), verify fit against target size ${brief.targetSize ?? 'M'}, and secure final hems.`,
          ]
        : [
            `01. Estabilize os painéis principais de ${roles.primary.name} (${pieces[0]?.name ?? 'base'}) e una com margem de 1,5 cm.`,
            `02. Aplique as secções contrastantes de ${roles.secondary.name} (${bp ? bp.template.seamArchitecturePt : 'abra as costuras a ferro'}).`,
            `03. Remate ${brief.neckline.trim() || 'o decote/cintura'} com vista de ${roles.accent.name} e execute ${trimSignature}.`,
            `04. Monte o fecho (${bp ? bp.template.closureSpecPt : 'fecho ou botões'}), confirme o caimento para o tamanho alvo ${brief.targetSize ?? 'M'} e finalize as bainhas.`,
          ]),
      ...(compatibilityMitigationStep ? [compatibilityMitigationStep] : []),
    ];

    return {
      id: `atelier-engine-${variationIndex}-${idx + 1}-${seedBase % 10000}`,
      name,
      description,
      targetCategory: effectiveCategory,
      cutId: cut.id,
      cutLabel,
      style: styleForProposal,
      silhouette: isEn
        ? `${cutLabel} — ${bp ? bp.template.silhouetteProfileEn : dir.silhouetteTagEn}`
        : `${cutLabel} — ${bp ? bp.template.silhouetteProfilePt : dir.silhouetteTagPt}`,
      materialsUsed: Array.from(new Set(allocations.map((a) => `${a.garmentName} (${a.fabricType})`))),
      fabricAllocations: allocations,
      patternPieces: pieces,
      additionalMaterials,
      cuttingInstructions,
      sewingSequence,
      assemblyNotes: bp
        ? isEn
          ? `${bp.template.seamArchitectureEn}. ${bp.template.closureSpecEn}.`
          : `${bp.template.seamArchitecturePt}. ${bp.template.closureSpecPt}.`
        : isEn
          ? dir.constructionApproachEn
          : dir.constructionApproachPt,
      estimatedLaborHours,
      complexity: bp?.template.complexity ?? dir.complexity,
      paletteHexes,
      validationStage: 'preliminary_technical',
      originalGarmentIds: garments.map((g) => g.id),
      visualKind: 'schematic_flat',
      visualSourceNote: isEn
        ? `Atelier Reverie Proprietary Engine · Procedural Preview (Not Generative AI) · Variation #${variationIndex + 1}`
        : `Motor Próprio Atelier Reverie · Pré-visualização Procedural (Não é IA Generativa) · Variação #${variationIndex + 1}`,
      refinementHistory: [],
      isDemoConcept: false,
    };
  });
}

/**
 * Smart Local Rule-Based Refinement Engine.
 * Interprets Portuguese & English refinement requests and actually updates
 * pattern piece dimensions (cm), fabric allocations, sleeves, pockets, and labor hours.
 */
export function refineProposalLocally(params: {
  concept: FashionConcept;
  instruction: string;
  garments: SessionSourceGarment[];
  language: Language;
}): { updated: FashionConcept; changesSummary: string } {
  const { concept, instruction, garments, language } = params;
  const isEn = language === 'en';
  const lower = instruction.toLowerCase();
  const changes: string[] = [];

  let nextPieces = concept.patternPieces.map((p) => ({ ...p }));
  let nextAdditional = [...concept.additionalMaterials];
  let nextSewing = [...concept.sewingSequence];
  let nextLabor = concept.estimatedLaborHours ?? 4.5;
  let nextComplexity = concept.complexity;

  // 1. Parse explicit cm delta if provided (e.g. "encurta 10 cm", "alongar 8cm")
  const cmMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*cm/);
  const parsedCm = cmMatch ? Math.min(30, Math.max(2, Math.round(Number(cmMatch[1].replace(',', '.'))))) : 10;

  if (/encurt|curt|mini|reduz.*bainha|shorten|shorter|crop/i.test(lower)) {
    nextPieces = nextPieces.map((p) => {
      if (
        p.heightCm !== null &&
        /saia|skirt|perna|leg|frente|front|costas|back|lower|inferior/i.test(p.name) &&
        p.heightCm > 26
      ) {
        return { ...p, heightCm: Math.max(22, p.heightCm - parsedCm) };
      }
      return p;
    });
    changes.push(isEn ? `shortened main panels by ${parsedCm} cm` : `encurtou painéis principais em ${parsedCm} cm`);
  } else if (/along|comprid|maxi|aument.*bainha|lengthen|longer/i.test(lower)) {
    nextPieces = nextPieces.map((p) => {
      if (
        p.heightCm !== null &&
        /saia|skirt|perna|leg|frente|front|costas|back|lower|inferior/i.test(p.name)
      ) {
        return { ...p, heightCm: Math.min(104, p.heightCm + parsedCm) };
      }
      return p;
    });
    changes.push(isEn ? `lengthened main panels by ${parsedCm} cm` : `alongou painéis principais em ${parsedCm} cm`);
  }

  // 2. Sleeve adjustments
  if (/sem manga|tirar.*manga|remover.*manga|sleeveless|remove.*sleeve/i.test(lower)) {
    const before = nextPieces.length;
    nextPieces = nextPieces.filter((p) => !/manga|sleeve/i.test(p.name));
    if (nextPieces.length < before) {
      nextLabor = Math.max(2, nextLabor - 0.5);
      changes.push(isEn ? 'removed sleeve pattern pieces' : 'removeu as peças de molde das mangas');
    }
  } else if (/adicion.*manga|com manga|add.*sleeve|long sleeve|manga comprida|manga balão/i.test(lower)) {
    const hasSleeve = nextPieces.some((p) => /manga|sleeve/i.test(p.name));
    if (!hasSleeve) {
      const targetGarment = garments[1] ?? garments[0];
      if (targetGarment) {
        nextPieces.push({
          id: `local-ref-sleeve-${Date.now()}`,
          name: isEn ? 'Added Tailored Sleeve' : 'Manga Adicionada',
          quantity: 2,
          widthCm: 30,
          heightCm: /curt|short/i.test(lower) ? 24 : 54,
          seamAllowanceCm: 1.5,
          requiredMaterial: targetGarment.fabricType,
          sourceGarmentId: targetGarment.id,
          sourceGarmentName: targetGarment.name,
          grainLocked: true,
          stretchRequired: 'none',
        });
        nextLabor = Math.round((nextLabor + 1) * 2) / 2;
        changes.push(isEn ? `added sleeve pieces from ${targetGarment.name}` : `adicionou mangas em ${targetGarment.name}`);
      }
    }
  }

  // 3. Pockets / Belt additions
  if (/bolso|pocket/i.test(lower) && !nextPieces.some((p) => /bolso|pocket/i.test(p.name))) {
    const accentGarment = garments[garments.length - 1] ?? garments[0];
    if (accentGarment) {
      nextPieces.push({
        id: `local-ref-pocket-${Date.now()}`,
        name: isEn ? 'Applied Patch Pockets' : 'Bolsos Aplicados',
        quantity: 2,
        widthCm: 15,
        heightCm: 18,
        seamAllowanceCm: 1.5,
        requiredMaterial: accentGarment.fabricType,
        sourceGarmentId: accentGarment.id,
        sourceGarmentName: accentGarment.name,
        grainLocked: false,
        stretchRequired: 'none',
      });
      nextLabor = Math.round((nextLabor + 0.5) * 2) / 2;
      changes.push(isEn ? 'added 2 patch pocket pattern pieces' : 'adicionou 2 peças de bolso aplicado');
    }
  }

  if (/cinto|faixa|belt|tie/i.test(lower) && !nextPieces.some((p) => /cinto|faixa|belt|waist band/i.test(p.name))) {
    const trimGarment = garments[garments.length - 1] ?? garments[0];
    if (trimGarment) {
      nextPieces.push({
        id: `local-ref-belt-${Date.now()}`,
        name: isEn ? 'Contrast Waist Belt' : 'Cinto / Faixa Contrastante',
        quantity: 1,
        widthCm: 42,
        heightCm: 9,
        seamAllowanceCm: 1.5,
        requiredMaterial: trimGarment.fabricType,
        sourceGarmentId: trimGarment.id,
        sourceGarmentName: trimGarment.name,
        grainLocked: false,
        stretchRequired: 'none',
      });
      changes.push(isEn ? 'added contrast waist belt piece' : 'adicionou peça de cinto/faixa contrastante');
    }
  }

  // 4. Fabric / garment swap detection (matches fabricType or garment name/color words)
  const fabricKeywords: Array<[RegExp, string]> = [
    [/ganga|denim|jeans/i, 'denim'],
    [/algod[aã]o|cotton|popelina|camisa/i, 'cotton'],
    [/l[aã]|wool|malha|camisola/i, 'wool'],
    [/seda|silk/i, 'silk'],
    [/linho|linen/i, 'linen'],
    [/pele|couro|leather/i, 'leather'],
    [/poli[eé]ster|polyester/i, 'polyester'],
  ];

  let requestedGarment: SessionSourceGarment | undefined;
  for (const [rx, fabricType] of fabricKeywords) {
    if (rx.test(lower)) {
      requestedGarment = garments.find((g) => g.fabricType === fabricType);
      if (requestedGarment) break;
    }
  }
  if (!requestedGarment) {
    requestedGarment = garments.find(
      (g) =>
        lower.includes(g.mainColor.toLowerCase()) ||
        lower.includes(g.name.toLowerCase().split(' ')[0]),
    );
  }

  if (requestedGarment) {
    const targetUpper = /corpete|peito|cima|topo|bodice|top|upper|cintura|waist/i.test(lower);
    const targetLower = /saia|baixo|perna|skirt|lower|bottom/i.test(lower);
    let swapped = 0;
    nextPieces = nextPieces.map((p, i) => {
      const shouldSwap = targetUpper
        ? i < 2 || /corpete|bodice|frente|front|cintura|waist/i.test(p.name)
        : targetLower
          ? /saia|skirt|perna|leg|lower|inferior/i.test(p.name)
          : i === 0 || i === 1;
      if (shouldSwap) {
        swapped++;
        return {
          ...p,
          sourceGarmentId: requestedGarment!.id,
          sourceGarmentName: requestedGarment!.name,
          requiredMaterial: requestedGarment!.fabricType,
        };
      }
      return p;
    });
    if (swapped > 0) {
      changes.push(
        isEn
          ? `reassigned ${swapped} pattern pieces to ${requestedGarment.name}`
          : `reatribuiu ${swapped} peças de molde para ${requestedGarment.name}`,
      );
    }
  }

  // 5. Simplification / DIY adjustment
  if (/simplific|mais f[aá]cil|diy|simple|easier/i.test(lower)) {
    nextComplexity = 'simple';
    nextLabor = Math.max(2.5, Math.round((nextLabor - 1) * 2) / 2);
    nextAdditional = nextAdditional.filter((m) => !/barbatana|boning/i.test(m));
    changes.push(isEn ? 'simplified construction to DIY complexity' : 'simplificou a construção para complexidade DIY');
  }

  const nextAllocations = buildAllocationsFromPieces(nextPieces, garments, language);
  const nextPalette = Array.from(
    new Set([...nextAllocations.map((a) => a.colorHex), ...concept.paletteHexes]),
  ).slice(0, 4);

  const summaryText =
    changes.length > 0
      ? changes.join('; ')
      : isEn
        ? `recorded custom tailoring note ("${instruction}")`
        : `registou especificação personalizada ("${instruction}")`;

  nextSewing = [
    ...nextSewing,
    isEn
      ? `0${nextSewing.length + 1}. Apply refinement: ${instruction} (${summaryText}).`
      : `0${nextSewing.length + 1}. Aplicar refinamento: ${instruction} (${summaryText}).`,
  ];

  const updated: FashionConcept = {
    ...concept,
    description: `${concept.description} ${
      isEn ? `[Refined locally: ${summaryText}.]` : `[Refinado no motor próprio: ${summaryText}.]`
    }`,
    patternPieces: nextPieces,
    fabricAllocations: nextAllocations,
    materialsUsed: Array.from(new Set(nextAllocations.map((a) => `${a.garmentName} (${a.fabricType})`))),
    additionalMaterials: nextAdditional,
    sewingSequence: nextSewing,
    estimatedLaborHours: nextLabor,
    complexity: nextComplexity,
    paletteHexes: nextPalette,
    validationStage: 'preliminary_technical',
    refinementHistory: [...concept.refinementHistory, instruction],
  };

  return {
    updated,
    changesSummary: isEn
      ? `Local creative engine updated the proposal: ${summaryText}. 2D cutting feasibility recalculated.`
      : `Motor criativo próprio atualizou a proposta: ${summaryText}. Viabilidade de corte 2D recalculada.`,
  };
}
