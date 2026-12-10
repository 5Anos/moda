import type {
  BodyMeasurements,
  CreationSession,
  DesignBrief,
  FashionConcept,
  Language,
  PartnerAtelier,
  PlatformConfig,
  SessionSourceGarment,
  SubscriptionPlan,
} from '../types/studio';
import { decomposeGarmentWithRange, summarizeGarmentRecovery } from '../engine/textileRecovery';
import { AI_RECOMMEND_CUT_ID, getCutLabel } from './cutCatalog';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';

export const STUDIO_ASSETS = {
  heroAtelier: `${BASE}src/assets/images/hero_atelier_upcycling_1796751266426.jpg`,
  editorialHeroCircular: `${BASE}src/assets/images/editorial_hero_circular_1796834863603.jpg`,
  editorialAuthMannequin: `${BASE}src/assets/images/editorial_auth_mannequin_1796834864194.jpg`,
  editorialBannerAtelier: `${BASE}src/assets/images/editorial_banner_atelier_1796834865565.jpg`,
  editorialBannerProjects: `${BASE}src/assets/images/editorial_banner_projects_1796834865240.jpg`,
  editorialSidebarCraft: `${BASE}src/assets/images/editorial_sidebar_craft_1796834866799.jpg`,
  editorialProcessFabric: `${BASE}src/assets/images/editorial_process_fabric_1796834867579.jpg`,
  denimJeans: `${BASE}src/assets/images/garment_denim_jeans_1796751268857.jpg`,
  blackSkirt: `${BASE}src/assets/images/garment_black_skirt_1796751268090.jpg`,
  whiteShirt: `${BASE}src/assets/images/garment_white_shirt_1796751268813.jpg`,
  redSweater: `${BASE}src/assets/images/garment_red_sweater_1796751270190.jpg`,
  rockEveningDress: `${BASE}src/assets/images/design_rock_evening_dress_1796751271292.jpg`,
};

export const EMPTY_BODY_MEASUREMENTS: BodyMeasurements = {
  easePreference: 'standard',
};

export const DEMO_BODY_MEASUREMENTS: BodyMeasurements = {
  bustCm: 88,
  waistCm: 70,
  hipsCm: 96,
  shoulderWidthCm: 39,
  heightCm: 168,
  armLengthCm: 58,
  inseamCm: 76,
  easePreference: 'standard',
  provenance: 'user_confirmed',
};

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  id: 'default',
  brandName: 'ATELIER REVERIE',
  defaultHourlyRateEur: 18,
  defaultVatPercent: 23,
  defaultPlatformFeePercent: 8,
  defaultDeliveryEur: 6.5,
  paymentGatewayConfigured: false,
  paymentProviderName: 'Gateway de pagamento por configurar',
  partnerNetworkConfigured: false,
  updatedAt: '2026-12-08T00:00:00.000Z',
};

/**
 * Explicitly labelled DEMONSTRATION placeholder ateliers.
 * Never presented as real verified partner businesses until real partners are onboarded.
 */
export const DEMO_EXAMPLE_ATELIERS: PartnerAtelier[] = [
  {
    id: 'demo-atelier-lisboa',
    name: 'Exemplo Demonstração — Ateliê Lisboa',
    city: 'Lisboa (Exemplo)',
    specialties: ['Alfaiataria Circular', 'Ganga Estruturada', 'Vestidos de Cerimónia'],
    hourlyRateEur: 20,
    leadTimeDays: 12,
    bioPt: 'Registo ilustrativo de demonstração para testar o fluxo de pedidos de orçamento. Não representa um parceiro comercial real ativo.',
    bioEn: 'Illustrative demonstration profile for testing the quotation workflow. Does not represent a live onboarded partner business.',
    isDemoExample: true,
    verified: false,
  },
  {
    id: 'demo-atelier-porto',
    name: 'Exemplo Demonstração — Oficina Porto',
    city: 'Porto (Exemplo)',
    specialties: ['Malhas e Lãs', 'Casacos', 'Transformação Multi-Tecido'],
    hourlyRateEur: 17,
    leadTimeDays: 10,
    bioPt: 'Registo ilustrativo de demonstração para simular estimativas de confeção externa.',
    bioEn: 'Illustrative demonstration profile for simulating external tailoring estimates.',
    isDemoExample: true,
    verified: false,
  },
];

/**
 * Commercial plan structure aligned strictly with session-based AI creations (zero wardrobe/inventory perks).
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Estúdio Base',
    audiencePt: 'Para experimentar sessões de criação circular',
    audienceEn: 'For exploring guided circular design sessions',
    monthlyPriceEur: 0,
    aiCreditsIncluded: 15,
    featuresPt: [
      'Sessões de criação guiada com fotografias temporárias privadas',
      'Geração de 3 propostas distintas por sessão (sujeito a créditos Atelier)',
      'Avaliação preliminar de viabilidade 2D e estimativa de custos',
      'Guarda apenas os projetos que aceitar explicitamente',
    ],
    featuresEn: [
      'Guided creation sessions with private temporary photographs',
      '3 distinct design proposals per session (subject to Atelier credits)',
      'Preliminary 2D feasibility evaluation and cost estimator',
      'Save only the design projects you explicitly accept',
    ],
    active: true,
  },
  {
    id: 'atelier_pro',
    name: 'Atelier Pro',
    audiencePt: 'Para criadores frequentes e projetos de costura à medida',
    audienceEn: 'For frequent creators and bespoke upcycling projects',
    monthlyPriceEur: 14.9,
    aiCreditsIncluded: 120,
    featuresPt: [
      'Projetos aceites sincronizados na nuvem Firebase',
      '120 créditos mensais + refinamento conversacional contínuo',
      'Exportação de planos de corte 2D SVG e fichas técnicas imprimíveis',
      'Valor mensal indicativo — pagamento online ainda por ativar',
    ],
    featuresEn: [
      'Cloud-synced accepted projects via Firebase',
      '120 monthly credits + ongoing conversational refinement',
      '2D cutting layout SVG export & printable technical dossiers',
      'Indicative monthly amount — online payment pending activation',
    ],
    active: true,
  },
  {
    id: 'maison_partner',
    name: 'Maison & Ateliê',
    audiencePt: 'Para designers independentes e oficinas de confeção',
    audienceEn: 'For independent fashion designers and tailoring workshops',
    monthlyPriceEur: 39.0,
    aiCreditsIncluded: 500,
    featuresPt: [
      'Sessões ilimitadas para projetos de clientes sem retenção de fotos de origem',
      '500 créditos mensais + relatórios técnicos de aproveitamento têxtil',
      'Integração com rede de ateliês parceiros verificados',
      'Valor mensal indicativo — pagamento online ainda por ativar',
    ],
    featuresEn: [
      'Unlimited client creation sessions with zero source photo retention',
      '500 monthly credits + technical textile utilization reports',
      'Integration with verified partner atelier network',
      'Indicative monthly amount — online payment pending activation',
    ],
    active: true,
  },
];

export function createEmptyDesignBrief(language: Language): DesignBrief {
  return {
    selectedGarmentIds: [],
    targetCategory: 'dress',
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: 'dress_asymmetric',
    targetCutLabel: getCutLabel('dress', 'dress_asymmetric', language),
    styles: ['rock', 'elegant'],
    preferredColors: '',
    silhouette: '',
    length: 'midi',
    neckline: '',
    collar: '',
    sleeveType: '',
    waistline: '',
    fit: 'tailored',
    decorativeDetails: '',
    textureCombinations: '',
    complexity: 'intermediate',
    dreamDescription: '',
    additionalInstructions: '',
  };
}

export function createEmptyCreationSession(
  language: Language,
  savedBody?: BodyMeasurements,
): CreationSession {
  return {
    sessionId: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    step: 'sources',
    sourceGarments: [],
    bodyMeasurements: savedBody ? { ...savedBody } : { ...EMPTY_BODY_MEASUREMENTS },
    saveBodyToProfile: false,
    finalGarmentMeasurements: {},
    brief: createEmptyDesignBrief(language),
    proposals: [],
    selectedProposalId: null,
    generationMode: null,
    hasUnsavedChanges: false,
    startedAt: new Date().toISOString(),
  };
}

/**
 * Builds an explicitly labelled 4-garment DEMONSTRATION session pack so evaluators
 * can test the full guided creation flow without uploading local files.
 * Never persisted to a permanent wardrobe.
 */
export function buildDemoSampleSessionGarments(language: Language): SessionSourceGarment[] {
  const now = new Date().toISOString();
  const isEn = language === 'en';

  const definitions: Array<{
    id: string;
    namePt: string;
    nameEn: string;
    category: SessionSourceGarment['category'];
    brand: string;
    commercialSize: SessionSourceGarment['commercialSize'];
    mainColorPt: string;
    mainColorEn: string;
    mainColorHex: string;
    secondaryColors: string[];
    condition: SessionSourceGarment['condition'];
    visibleDamagePt: string;
    visibleDamageEn: string;
    fabricType: SessionSourceGarment['fabricType'];
    compositionPt: string;
    compositionEn: string;
    compositionConfirmed: boolean;
    thickness: SessionSourceGarment['thickness'];
    weightGsm: number;
    texturePt: string;
    textureEn: string;
    stretch: SessionSourceGarment['stretch'];
    photoUrl: string;
    measurements: SessionSourceGarment['measurements'];
    silhouettePt: string;
    silhouetteEn: string;
    constructionPt: string[];
    constructionEn: string[];
    fasteningsPt: string[];
    fasteningsEn: string[];
    missingMeasurements: string[];
  }> = [
    {
      id: 'demo-src-denim-jeans',
      namePt: 'Calças de Ganga Índigo (Exemplo)',
      nameEn: 'Indigo Denim Jeans (Demo Sample)',
      category: 'jeans',
      brand: 'Exemplo Estúdio',
      commercialSize: 'M',
      mainColorPt: 'Azul Índigo Escuro',
      mainColorEn: 'Deep Indigo Blue',
      mainColorHex: '#243B5A',
      secondaryColors: ['Cobre'],
      condition: 'good',
      visibleDamagePt: 'Ligeiro desgaste na bainha inferior (5 cm)',
      visibleDamageEn: 'Minor cuff wear at bottom hem (5 cm)',
      fabricType: 'denim',
      compositionPt: '98% Algodão, 2% Elastano (Etiqueta confirmada)',
      compositionEn: '98% Cotton, 2% Elastane (Confirmed label)',
      compositionConfirmed: true,
      thickness: 'heavy',
      weightGsm: 360,
      texturePt: 'Sarja diagonal estruturada',
      textureEn: 'Structured diagonal twill weave',
      stretch: 'low',
      photoUrl: STUDIO_ASSETS.denimJeans,
      measurements: { lengthCm: 102, widthCm: 46, waistCm: 76, provenance: 'physically_measured' },
      silhouettePt: 'Corte reto de cintura média',
      silhouetteEn: 'Straight-leg mid-rise silhouette',
      constructionPt: ['Costura dupla lateral', '5 bolsos com rebites', 'Cós com presilhas'],
      constructionEn: ['Flat-felled outer seams', '5-pocket riveted build', 'Structured belt-loop waistband'],
      fasteningsPt: ['Botão metálico', 'Fecho de correr metálico'],
      fasteningsEn: ['Metal shank button', 'Metal fly zipper'],
      missingMeasurements: [],
    },
    {
      id: 'demo-src-black-skirt',
      namePt: 'Saia Midi Plissada Preta (Exemplo)',
      nameEn: 'Pleated Black Midi Skirt (Demo Sample)',
      category: 'skirt',
      brand: 'Exemplo Estúdio',
      commercialSize: 'M',
      mainColorPt: 'Preto Mate',
      mainColorEn: 'Matte Charcoal Black',
      mainColorHex: '#1C1C1E',
      secondaryColors: [],
      condition: 'excellent',
      visibleDamagePt: 'Sem danos visíveis',
      visibleDamageEn: 'No visible damage',
      fabricType: 'wool',
      compositionPt: '70% Lã Fria, 30% Poliéster (Etiqueta confirmada)',
      compositionEn: '70% Virgin Wool, 30% Polyester (Confirmed label)',
      compositionConfirmed: true,
      thickness: 'medium',
      weightGsm: 245,
      texturePt: 'Lã fina de alfaiataria com pregas vincadas',
      textureEn: 'Fine suiting wool weave with pressed pleats',
      stretch: 'none',
      photoUrl: STUDIO_ASSETS.blackSkirt,
      measurements: { lengthCm: 74, widthCm: 64, waistCm: 72, provenance: 'physically_measured' },
      silhouettePt: 'Evasê midi estruturada',
      silhouetteEn: 'Structured A-line midi',
      constructionPt: ['Pregas regulares na cintura', 'Cós entretelado', 'Bainha invisível'],
      constructionEn: ['Knife pleats from waist', 'Interfaced waistband', 'Blind hem'],
      fasteningsPt: ['Fecho invisível lateral'],
      fasteningsEn: ['Concealed side zipper'],
      missingMeasurements: [],
    },
    {
      id: 'demo-src-white-shirt',
      namePt: 'Camisa Branca Popelina (Exemplo)',
      nameEn: 'White Cotton Poplin Shirt (Demo Sample)',
      category: 'shirt',
      brand: 'Exemplo Estúdio',
      commercialSize: 'M',
      mainColorPt: 'Branco Marfim',
      mainColorEn: 'Crisp Ivory White',
      mainColorHex: '#F7F5F0',
      secondaryColors: ['Madrepérola'],
      condition: 'excellent',
      visibleDamagePt: 'Sem manchas nem rasgões',
      visibleDamageEn: 'No stains or tears',
      fabricType: 'cotton',
      compositionPt: '100% Algodão Popelina (Etiqueta confirmada)',
      compositionEn: '100% Cotton Poplin (Confirmed label)',
      compositionConfirmed: true,
      thickness: 'light',
      weightGsm: 140,
      texturePt: 'Popelina lisa de toque seco e estruturado',
      textureEn: 'Crisp smooth cotton poplin',
      stretch: 'none',
      photoUrl: STUDIO_ASSETS.whiteShirt,
      measurements: { lengthCm: 70, widthCm: 54, chestCm: 100, sleeveLengthCm: 60, provenance: 'physically_measured' },
      silhouettePt: 'Camisa clássica de corte direito',
      silhouetteEn: 'Classic tailored button-down',
      constructionPt: ['Colarinho estruturado', 'Carcela frontal', 'Punhos duplos'],
      constructionEn: ['Structured collar', 'Front button placket', 'Double cuffs'],
      fasteningsPt: ['8 botões em madrepérola'],
      fasteningsEn: ['8 mother-of-pearl buttons'],
      missingMeasurements: [],
    },
    {
      id: 'demo-src-red-sweater',
      namePt: 'Camisola Vermelha de Lã (Exemplo)',
      nameEn: 'Crimson Ribbed Wool Sweater (Demo Sample)',
      category: 'sweater',
      brand: 'Exemplo Estúdio',
      commercialSize: 'M',
      mainColorPt: 'Vermelho Carmesim',
      mainColorEn: 'Deep Crimson Red',
      mainColorHex: '#8E1F2A',
      secondaryColors: [],
      condition: 'good',
      visibleDamagePt: 'Pequeno puxão na manga esquerda (aproveitável para detalhes)',
      visibleDamageEn: 'Small snag on left sleeve (usable for trims)',
      fabricType: 'wool',
      compositionPt: 'Desconhecida (etiqueta removida)',
      compositionEn: 'Unknown (label removed)',
      compositionConfirmed: false,
      thickness: 'medium',
      weightGsm: 290,
      texturePt: 'Malha canelada vertical com boa recuperação elástica',
      textureEn: 'Vertical ribbed knit with responsive recovery',
      stretch: 'high',
      photoUrl: STUDIO_ASSETS.redSweater,
      measurements: { lengthCm: 62, widthCm: 50, provenance: 'ai_estimated' },
      silhouettePt: 'Camisola de gola redonda ajustada',
      silhouetteEn: 'Crewneck ribbed knit pullover',
      constructionPt: ['Malha canelada', 'Gola, punhos e cós em canelado duplo'],
      constructionEn: ['Ribbed knit body', 'Double-ribbed collar, cuffs, and hem'],
      fasteningsPt: ['Sem fechos'],
      fasteningsEn: ['No fastenings'],
      missingMeasurements: ['chestCm', 'composition'],
    },
  ];

  return definitions.map((d) => {
    const { panels, range, provenance } = decomposeGarmentWithRange({
      garmentId: d.id,
      garmentName: isEn ? d.nameEn : d.namePt,
      category: d.category,
      commercialSize: d.commercialSize,
      sizingProfile: 'womenswear',
      brand: d.brand,
      fabricType: d.fabricType,
      mainColor: isEn ? d.mainColorEn : d.mainColorPt,
      mainColorHex: d.mainColorHex,
      stretch: d.stretch,
      condition: d.condition,
      lengthCm: d.measurements.lengthCm,
      widthCm: d.measurements.widthCm,
      hasAiAnalysis: false,
      language,
    });
    const summary = summarizeGarmentRecovery(panels);

    return {
      id: d.id,
      name: isEn ? d.nameEn : d.namePt,
      category: d.category,
      brand: d.brand,
      commercialSize: d.commercialSize,
      sizingProfile: 'womenswear',
      mainColor: isEn ? d.mainColorEn : d.mainColorPt,
      mainColorHex: d.mainColorHex,
      secondaryColors: d.secondaryColors,
      condition: d.condition,
      visibleDamage: isEn ? d.visibleDamageEn : d.visibleDamagePt,
      stains: isEn ? 'None' : 'Nenhuma',
      existingModifications: isEn ? 'None' : 'Nenhuma',
      comments: isEn
        ? 'Temporary demonstration garment for testing the guided creation session.'
        : 'Peça temporária de demonstração para testar a sessão de criação guiada.',
      fabricType: d.fabricType,
      composition: isEn ? d.compositionEn : d.compositionPt,
      compositionConfirmed: d.compositionConfirmed,
      thickness: d.thickness,
      weightGsm: d.weightGsm,
      texture: isEn ? d.textureEn : d.texturePt,
      stretch: d.stretch,
      tempPhotos: [
        {
          id: `${d.id}-front`,
          angle: 'front',
          objectUrl: d.photoUrl,
          mimeType: 'image/jpeg',
          sizeBytes: 0,
          caption: isEn ? 'Demo preview photo (session-only)' : 'Fotografia de demonstração (apenas sessão)',
          addedAt: now,
        },
      ],
      measurements: { ...d.measurements, provenance },
      aiAnalysis: {
        silhouette: isEn ? d.silhouetteEn : d.silhouettePt,
        visibleConstruction: isEn ? d.constructionEn : d.constructionPt,
        detectedFastenings: isEn ? d.fasteningsEn : d.fasteningsPt,
        reusableSections: panels.map((p) => p.name),
        missingMeasurements: d.missingMeasurements,
        confidenceNote: isEn
          ? 'Demonstration metadata: visually detected construction separated from physically measured panel dimensions.'
          : 'Metadados de demonstração: construção visual separada das medições físicas de painel.',
        analyzedAt: now,
      },
      recoveredPanels: panels,
      recoveryRange: range,
      ...summary,
      disassemblyConfirmed: false,
      provenance,
      isDemoSample: true,
    };
  });
}

export function buildDemoDesignBrief(garmentIds: string[], language: Language): DesignBrief {
  const cutId = 'dress_asymmetric';
  return {
    selectedGarmentIds: garmentIds,
    targetCategory: 'dress',
    targetSize: 'M',
    targetSizingProfile: 'womenswear',
    targetFit: 'regular',
    targetCutId: cutId,
    targetCutLabel: getCutLabel('dress', cutId, language),
    styles: ['rock', 'elegant'],
    preferredColors:
      language === 'en'
        ? 'Indigo, matte black, crisp white, crimson accent'
        : 'Índigo, preto mate, branco marfim e detalhe carmesim',
    silhouette:
      language === 'en'
        ? 'Fitted corset waist with asymmetrical midi drape'
        : 'Cintura espartilhada marcada com saia midi assimétrica',
    length: 'midi',
    neckline: language === 'en' ? 'Asymmetrical architectural lapel' : 'Decote assimétrico com lapela arquitetónica',
    collar: language === 'en' ? 'Deconstructed shirt collar stand' : 'Colarinho desconstruído',
    sleeveType: language === 'en' ? 'Sleeveless structured shoulder' : 'Sem mangas com ombro estruturado',
    waistline: language === 'en' ? 'High defined sculpted waist' : 'Cintura subida estruturada',
    fit: 'asymmetrical',
    decorativeDetails:
      language === 'en'
        ? 'Contrasting felled denim topstitching and braided crimson waist trim'
        : 'Pespontos de ganga contrastantes e trança carmesim na cintura',
    textureCombinations:
      language === 'en'
        ? 'Raw denim twill + pleated suiting wool + crisp cotton poplin + ribbed knit'
        : 'Sarja de ganga + lã plissada + popelina de algodão + malha canelada',
    complexity: 'intermediate',
    dreamDescription:
      language === 'en'
        ? 'A sophisticated rock-style evening dress made from the black skirt, denim jeans, white shirt and red sweater, featuring an asymmetrical silhouette, fitted waist and contrasting textures.'
        : 'Quero um vestido de noite sofisticado de estilo rock feito com a saia preta, calças de ganga, camisa branca e camisola vermelha, com corte assimétrico, cintura marcada e texturas contrastantes.',
    additionalInstructions: '',
  };
}

/**
 * Explicitly labelled DEMONSTRATION example proposals (3 distinct options)
 * used ONLY when the user explores demonstration examples.
 * Never consumes credits and never calls any external AI service.
 */
export function buildDemoExampleProposals(
  garments: SessionSourceGarment[],
  brief: DesignBrief,
  language: Language,
): FashionConcept[] {
  const isEn = language === 'en';
  const primary = garments[0];
  const secondary = garments[1] ?? primary;
  const tertiary = garments[2] ?? secondary;
  const accent = garments[3] ?? tertiary;

  const palette = [
    primary?.mainColorHex ?? '#243B5A',
    secondary?.mainColorHex ?? '#1C1C1E',
    tertiary?.mainColorHex ?? '#F7F5F0',
    accent?.mainColorHex ?? '#8E1F2A',
  ];

  const cat = brief.targetCategory;
  const resolvedCutId = brief.targetCutId || AI_RECOMMEND_CUT_ID;
  const resolvedCutLabel = getCutLabel(cat, resolvedCutId, language);
  const style = brief.styles[0] ?? 'rock';

  return [
    {
      id: `demo-prop-1-${Date.now()}`,
      name: isEn
        ? `Proposal 1 · Nocturne Sculpted (${resolvedCutLabel})`
        : `Proposta 1 · Nocturne Esculpido (${resolvedCutLabel})`,
      description: isEn
        ? `Example demonstration proposal interpreting a ${resolvedCutLabel} silhouette by pairing structured panels from ${primary?.name ?? 'Garment 1'} with fluid drape from ${secondary?.name ?? 'Garment 2'} and contrasting detail from ${tertiary?.name ?? 'Garment 3'}.`
        : `Proposta ilustrativa de demonstração que interpreta o corte ${resolvedCutLabel} unindo painéis estruturados de ${primary?.name ?? 'Peça 1'} com o cair fluido de ${secondary?.name ?? 'Peça 2'} e detalhe contrastante de ${tertiary?.name ?? 'Peça 3'}.`,
      targetCategory: cat,
      cutId: resolvedCutId,
      cutLabel: resolvedCutLabel,
      style,
      silhouette: `${resolvedCutLabel} · ${brief.length}`,
      validationStage: 'preliminary_technical',
      materialsUsed: [primary?.name, secondary?.name, tertiary?.name, accent?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: primary?.id ?? 'src-1',
          garmentName: primary?.name ?? 'Peça 1',
          fabricType: primary?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Primary leg/body panels'] : ['Painéis principais de perna/corpo'],
          roleInDesign: isEn ? 'Structured upper architectural panels' : 'Painéis superiores estruturados',
          estimatedAreaCm2: 3200,
        },
        {
          garmentId: secondary?.id ?? 'src-2',
          garmentName: secondary?.name ?? 'Peça 2',
          fabricType: secondary?.fabricType ?? 'wool',
          colorHex: palette[1],
          sectionsUsed: isEn ? ['Front & back main drape panels'] : ['Painéis principais frontal e traseiro'],
          roleInDesign: isEn ? 'Primary lower drape and movement' : 'Corpo principal inferior com movimento',
          estimatedAreaCm2: 5800,
        },
        {
          garmentId: tertiary?.id ?? 'src-3',
          garmentName: tertiary?.name ?? 'Peça 3',
          fabricType: tertiary?.fabricType ?? 'cotton',
          colorHex: palette[2],
          sectionsUsed: isEn ? ['Front placket & back panel'] : ['Carcela frontal e painel traseiro'],
          roleInDesign: isEn ? 'Contrast lapel and interior facing' : 'Lapela contrastante e vista interior',
          estimatedAreaCm2: 1850,
        },
      ],
      patternPieces: [
        {
          id: 'pp-demo1-upper-f',
          name: isEn ? 'Upper Front Panel' : 'Painel Superior Frente',
          quantity: 2,
          widthCm: 14,
          heightCm: 36,
          seamAllowanceCm: 1.5,
          requiredMaterial: primary?.fabricType ?? 'denim',
          sourceGarmentId: primary?.id ?? 'src-1',
          sourceGarmentName: primary?.name ?? 'Peça 1',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo1-upper-b',
          name: isEn ? 'Upper Back Panel' : 'Painel Superior Costas',
          quantity: 2,
          widthCm: 15,
          heightCm: 34,
          seamAllowanceCm: 1.5,
          requiredMaterial: primary?.fabricType ?? 'denim',
          sourceGarmentId: primary?.id ?? 'src-1',
          sourceGarmentName: primary?.name ?? 'Peça 1',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo1-main-f',
          name: isEn ? 'Main Lower Front Panel' : 'Painel Principal Inferior Frente',
          quantity: 1,
          widthCm: 48,
          heightCm: 60,
          seamAllowanceCm: 1.5,
          requiredMaterial: secondary?.fabricType ?? 'wool',
          sourceGarmentId: secondary?.id ?? 'src-2',
          sourceGarmentName: secondary?.name ?? 'Peça 2',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo1-main-b',
          name: isEn ? 'Main Lower Back Panel' : 'Painel Principal Inferior Costas',
          quantity: 1,
          widthCm: 48,
          heightCm: 62,
          seamAllowanceCm: 1.5,
          requiredMaterial: secondary?.fabricType ?? 'wool',
          sourceGarmentId: secondary?.id ?? 'src-2',
          sourceGarmentName: secondary?.name ?? 'Peça 2',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo1-lapel',
          name: isEn ? 'Contrast Lapel / Facing' : 'Lapela / Vista Contrastante',
          quantity: 2,
          widthCm: 16,
          heightCm: 36,
          seamAllowanceCm: 1.5,
          requiredMaterial: tertiary?.fabricType ?? 'cotton',
          sourceGarmentId: tertiary?.id ?? 'src-3',
          sourceGarmentName: tertiary?.name ?? 'Peça 3',
          grainLocked: false,
          stretchRequired: 'none',
        },
      ],
      additionalMaterials: isEn
        ? ['Concealed zipper (40 cm)', 'Fusible woven interfacing', 'Matching topstitching thread']
        : ['Fecho invisível (40 cm)', 'Entretela termocolante tecida', 'Linha de pesponto reforçada'],
      cuttingInstructions: isEn
        ? [
            'Unpick existing structural seams and steam-press panels flat before marking.',
            'Respect vertical straight grain on primary structural panels.',
            'Verify curved seam allowances manually before cutting.',
          ]
        : [
            'Desmanche as costuras estruturais e passe os painéis a vapor antes de riscar.',
            'Respeite rigorosamente o fio direito vertical nos painéis principais.',
            'Valide manualmente as curvas de cava e cintura antes do corte definitivo.',
          ],
      sewingSequence: isEn
        ? [
            '01. Assemble structured upper panels with 1.5 cm seam allowances and press open.',
            '02. Interface and baste contrast lapel/facing.',
            '03. Join primary lower panels and connect smoothly at waistline/join seam.',
            '04. Insert concealed zipper and finish hems.',
          ]
        : [
            '01. Una os painéis superiores estruturados com 1,5 cm de margem e abra a ferro.',
            '02. Aplique entretela na lapela/vista contrastante e alinhave.',
            '03. Una os painéis inferiores e ligue na linha de cintura/união.',
            '04. Aplique o fecho invisível e finalize as bainhas.',
          ],
      assemblyNotes: isEn
        ? 'Demonstration concept — run the Atelier Reverie proprietary engine for proposals adapted to your source garments.'
        : 'Conceito ilustrativo de demonstração — execute o motor proprietário Atelier Reverie para propostas adaptadas às suas peças.',
      estimatedLaborHours: 5.5,
      complexity: 'intermediate',
      previewImageUrl: cat === 'dress' ? STUDIO_ASSETS.rockEveningDress : undefined,
      visualKind: cat === 'dress' ? 'demo_example' : 'schematic_flat',
      visualSourceNote: isEn
        ? 'Demonstration illustrative visual (not generative AI)'
        : 'Visual ilustrativo de demonstração (não gerado por IA generativa)',
      paletteHexes: palette,
      refinementHistory: [],
      isDemoConcept: true,
    },
    {
      id: `demo-prop-2-${Date.now()}`,
      name: isEn
        ? `Proposal 2 · Sovereign Tailored (${resolvedCutLabel})`
        : `Proposta 2 · Sovereign Alfaiataria (${resolvedCutLabel})`,
      description: isEn
        ? `A sharper, architectural tailoring interpretation of ${resolvedCutLabel}, emphasizing clean panel geometry and minimal waste across the recovered sections.`
        : `Interpretação de alfaiataria mais depurada e arquitetónica para o corte ${resolvedCutLabel}, privilegiando geometria limpa e aproveitamento máximo dos painéis recuperados.`,
      targetCategory: cat,
      cutId: resolvedCutId,
      cutLabel: resolvedCutLabel,
      style: brief.styles[1] ?? 'elegant',
      silhouette: isEn ? `Architectural tailored ${resolvedCutLabel}` : `Alfaiataria arquitetónica · ${resolvedCutLabel}`,
      validationStage: 'preliminary_technical',
      materialsUsed: [secondary?.name, primary?.name, tertiary?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: secondary?.id ?? 'src-2',
          garmentName: secondary?.name ?? 'Peça 2',
          fabricType: secondary?.fabricType ?? 'wool',
          colorHex: palette[1],
          sectionsUsed: isEn ? ['Full clean panels'] : ['Painéis principais limpos'],
          roleInDesign: isEn ? 'Clean tailored column structure' : 'Estrutura principal de alfaiataria',
          estimatedAreaCm2: 5200,
        },
        {
          garmentId: primary?.id ?? 'src-1',
          garmentName: primary?.name ?? 'Peça 1',
          fabricType: primary?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Structured side panels & waistband'] : ['Painéis laterais estruturados e cós'],
          roleInDesign: isEn ? 'Contoured side basque & belt architecture' : 'Recortes laterais estruturados e faixa',
          estimatedAreaCm2: 2600,
        },
      ],
      patternPieces: [
        {
          id: 'pp-demo2-col-f',
          name: isEn ? 'Tailored Front Body' : 'Corpo Frontal de Alfaiataria',
          quantity: 1,
          widthCm: 44,
          heightCm: 60,
          seamAllowanceCm: 1.5,
          requiredMaterial: secondary?.fabricType ?? 'wool',
          sourceGarmentId: secondary?.id ?? 'src-2',
          sourceGarmentName: secondary?.name ?? 'Peça 2',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo2-col-b',
          name: isEn ? 'Tailored Back Body' : 'Corpo Traseiro de Alfaiataria',
          quantity: 1,
          widthCm: 44,
          heightCm: 60,
          seamAllowanceCm: 1.5,
          requiredMaterial: secondary?.fabricType ?? 'wool',
          sourceGarmentId: secondary?.id ?? 'src-2',
          sourceGarmentName: secondary?.name ?? 'Peça 2',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo2-basque',
          name: isEn ? 'Structured Side Panel' : 'Recorte Lateral Estruturado',
          quantity: 4,
          widthCm: 16,
          heightCm: 28,
          seamAllowanceCm: 1.5,
          requiredMaterial: primary?.fabricType ?? 'denim',
          sourceGarmentId: primary?.id ?? 'src-1',
          sourceGarmentName: primary?.name ?? 'Peça 1',
          grainLocked: true,
          stretchRequired: 'none',
        },
      ],
      additionalMaterials: isEn
        ? ['Invisible zipper (35 cm)', 'Bias binding', 'Tailoring hooks']
        : ['Fecho invisível (35 cm)', 'Viés de acabamento', 'Colchetes de alfaiataria'],
      cuttingInstructions: isEn
        ? ['Press all folds flat and verify straight grain alignment.', 'Cut mirrored pairs carefully for left/right symmetry.']
        : ['Passe a vapor todos os vincos e verifique o alinhamento do fio.', 'Corte os pares espelhados com atenção à simetria esquerda/direita.'],
      sewingSequence: isEn
        ? ['01. Join primary front and back seams.', '02. Topstitch structured contrast side panels.', '03. Insert zipper and blind-stitch hem.']
        : ['01. Una as costuras principais de frente e costas.', '02. Pesponte os recortes laterais contrastantes.', '03. Aplique o fecho e faça bainha invisível.'],
      assemblyNotes: isEn
        ? 'Steam-shape seams over a tailor ham for crisp couture finish.'
        : 'Molde as costuras a vapor sobre almofada de alfaiate para acabamento depurado.',
      estimatedLaborHours: 6.0,
      complexity: 'couture',
      visualKind: 'schematic_flat',
      visualSourceNote: isEn
        ? 'Schematic technical flat preview (not AI photo)'
        : 'Pré-visualização esquemática técnica (não fotografia IA)',
      paletteHexes: palette,
      refinementHistory: [],
      isDemoConcept: true,
    },
    {
      id: `demo-prop-3-${Date.now()}`,
      name: isEn
        ? `Proposal 3 · Chiado Modular (${resolvedCutLabel})`
        : `Proposta 3 · Chiado Modular (${resolvedCutLabel})`,
      description: isEn
        ? `A lighter, accessible construction of ${resolvedCutLabel} designed for lower sewing complexity while highlighting contrasting trims and modular belt/harness elements.`
        : `Construção mais leve e acessível para o corte ${resolvedCutLabel}, com menor complexidade de costura e elementos modulares destacáveis.`,
      targetCategory: cat,
      cutId: resolvedCutId,
      cutLabel: resolvedCutLabel,
      style: 'avant_garde',
      silhouette: isEn ? `Modular paneled ${resolvedCutLabel}` : `Modular em painéis · ${resolvedCutLabel}`,
      validationStage: 'preliminary_technical',
      materialsUsed: [tertiary?.name, primary?.name, secondary?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: tertiary?.id ?? 'src-3',
          garmentName: tertiary?.name ?? 'Peça 3',
          fabricType: tertiary?.fabricType ?? 'cotton',
          colorHex: palette[2],
          sectionsUsed: isEn ? ['Upper body & placket'] : ['Corpo superior e carcela'],
          roleInDesign: isEn ? 'Deconstructed upper body' : 'Corpo superior desconstruído',
          estimatedAreaCm2: 3400,
        },
        {
          garmentId: primary?.id ?? 'src-1',
          garmentName: primary?.name ?? 'Peça 1',
          fabricType: primary?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Waistband & strips'] : ['Cós e faixas'],
          roleInDesign: isEn ? 'Detachable structured waist harness' : 'Arnês de cintura destacável',
          estimatedAreaCm2: 1900,
        },
      ],
      patternPieces: [
        {
          id: 'pp-demo3-top-f',
          name: isEn ? 'Deconstructed Upper Front' : 'Frente Superior Desconstruída',
          quantity: 2,
          widthCm: 20,
          heightCm: 40,
          seamAllowanceCm: 1.5,
          requiredMaterial: tertiary?.fabricType ?? 'cotton',
          sourceGarmentId: tertiary?.id ?? 'src-3',
          sourceGarmentName: tertiary?.name ?? 'Peça 3',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo3-harness',
          name: isEn ? 'Modular Waist Belt' : 'Cinto Modular Estruturado',
          quantity: 2,
          widthCm: 16,
          heightCm: 38,
          seamAllowanceCm: 1.5,
          requiredMaterial: primary?.fabricType ?? 'denim',
          sourceGarmentId: primary?.id ?? 'src-1',
          sourceGarmentName: primary?.name ?? 'Peça 1',
          grainLocked: false,
          stretchRequired: 'none',
        },
        {
          id: 'pp-demo3-lower',
          name: isEn ? 'Fluid Lower Panel' : 'Painel Inferior Fluido',
          quantity: 1,
          widthCm: 48,
          heightCm: 58,
          seamAllowanceCm: 1.5,
          requiredMaterial: secondary?.fabricType ?? 'wool',
          sourceGarmentId: secondary?.id ?? 'src-2',
          sourceGarmentName: secondary?.name ?? 'Peça 2',
          grainLocked: true,
          stretchRequired: 'none',
        },
      ],
      additionalMaterials: isEn
        ? ['2 matte metal D-rings', 'All-purpose polyester thread']
        : ['2 argolas metálicas mate em D', 'Linha de costura poliéster'],
      cuttingInstructions: isEn
        ? ['Retain original placket/waistband trims to minimize extra finishing work.']
        : ['Aproveite carcelas e cós originais para reduzir o trabalho de acabamento.'],
      sewingSequence: isEn
        ? ['01. Shape upper body darts.', '02. Join lower panel.', '03. Construct detachable modular belt with D-rings.']
        : ['01. Crie as pinças do corpo superior.', '02. Una o painel inferior.', '03. Monte o cinto modular destacável com argolas em D.'],
      assemblyNotes: isEn
        ? 'Ideal for confident DIY makers.'
        : 'Ideal para confeção própria (DIY) com acabamento limpo.',
      estimatedLaborHours: 4.5,
      complexity: 'simple',
      visualKind: 'schematic_flat',
      visualSourceNote: isEn
        ? 'Schematic technical flat preview (not AI photo)'
        : 'Pré-visualização esquemática técnica (não fotografia IA)',
      paletteHexes: palette,
      refinementHistory: [],
      isDemoConcept: true,
    },
  ];
}
