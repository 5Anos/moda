import type {
  BodyMeasurements,
  DesignBrief,
  FashionConcept,
  Garment,
  Language,
  PartnerAtelier,
  PlatformConfig,
  SubscriptionPlan,
} from '../types/studio';
import { decomposeGarmentPanels, summarizeGarmentRecovery } from '../engine/textileRecovery';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';

export const STUDIO_ASSETS = {
  heroAtelier: `${BASE}src/assets/images/hero_atelier_upcycling_1796751266426.jpg`,
  denimJeans: `${BASE}src/assets/images/garment_denim_jeans_1796751268857.jpg`,
  blackSkirt: `${BASE}src/assets/images/garment_black_skirt_1796751268090.jpg`,
  whiteShirt: `${BASE}src/assets/images/garment_white_shirt_1796751268813.jpg`,
  redSweater: `${BASE}src/assets/images/garment_red_sweater_1796751270190.jpg`,
  rockEveningDress: `${BASE}src/assets/images/design_rock_evening_dress_1796751271292.jpg`,
};

export const DEFAULT_BODY_MEASUREMENTS: BodyMeasurements = {
  bustCm: 88,
  waistCm: 70,
  hipsCm: 96,
  shoulderWidthCm: 39,
  heightCm: 168,
  armLengthCm: 58,
  inseamCm: 76,
  easePreference: 'standard',
};

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  id: 'default',
  brandName: 'ATELIER REVERIE',
  defaultHourlyRateEur: 18,
  defaultVatPercent: 23,
  defaultPlatformFeePercent: 8,
  defaultDeliveryEur: 6.5,
  paymentGatewayConfigured: false,
  paymentProviderName: 'Stripe (Por configurar)',
  updatedAt: '2026-12-08T00:00:00.000Z',
};

export const PARTNER_ATELIERS: PartnerAtelier[] = [
  {
    id: 'atelier-chiado',
    name: 'Ateliê Alfaiataria Chiado',
    city: 'Lisboa',
    specialties: ['Alta-Costura', 'Upcycling de Ganga', 'Vestidos de Noite'],
    hourlyRateEur: 20,
    leadTimeDays: 12,
    rating: 4.9,
    completedProjects: 148,
    bioPt: 'Especialistas em reconstrução estruturada de vestuário de cerimónia e alfaiataria contemporânea sustentável.',
    bioEn: 'Specialists in structured eveningwear reconstruction and contemporary sustainable tailoring.',
    verified: true,
  },
  {
    id: 'atelier-cedofeita',
    name: 'Oficina Têxtil Cedofeita',
    city: 'Porto',
    specialties: ['Malhas e Lãs', 'Casacos Estruturados', 'Moda Circular'],
    hourlyRateEur: 17,
    leadTimeDays: 10,
    rating: 4.8,
    completedProjects: 94,
    bioPt: 'Ateliê portuense focado em transformação de tecidos pesados, lãs merino e técnicas de patchwork de precisão.',
    bioEn: 'Porto-based atelier focused on heavyweight denim, merino knit transformations, and precision patchwork.',
    verified: true,
  },
  {
    id: 'atelier-guimaraes',
    name: 'Casa do Molde & Corte',
    city: 'Guimarães',
    specialties: ['Modelagem Técnica', 'Graduação de Moldes', 'Produção Lote Pequeno'],
    hourlyRateEur: 15,
    leadTimeDays: 9,
    rating: 4.7,
    completedProjects: 215,
    bioPt: 'Herança têxtil do Vale do Ave dedicada à engenharia de moldes, corte de precisão e acabamentos de luxo.',
    bioEn: 'Vale do Ave textile heritage dedicated to technical pattern making, precision cutting, and luxury finishes.',
    verified: true,
  },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Estúdio Base',
    audiencePt: 'Para explorar o guarda-roupa circular',
    audienceEn: 'For getting started with circular design',
    monthlyPriceEur: 0,
    aiCreditsIncluded: 15,
    featuresPt: [
      'Até 12 peças no Guarda-Roupa Digital',
      'Motor de Recuperação Têxtil completo',
      '15 créditos IA incluídos para reconhecimento e conceitos',
      'Estimativa de custos DIY e Ateliê',
    ],
    featuresEn: [
      'Up to 12 garments in Digital Wardrobe',
      'Full Textile Recovery Engine',
      '15 AI credits included for recognition & design concepts',
      'DIY & Atelier cost estimator',
    ],
    active: true,
  },
  {
    id: 'atelier_pro',
    name: 'Atelier Pro',
    audiencePt: 'Para criadores frequentes e guarda-roupas completos',
    audienceEn: 'For active upcyclers and full wardrobes',
    monthlyPriceEur: null, // Admin configurable
    aiCreditsIncluded: 120,
    featuresPt: [
      'Peças e projetos ilimitados na nuvem Firebase',
      '120 créditos IA mensais + refinamentos avançados',
      'Otimizador Inteligente 2D com exportação de fichas técnicas',
      'Prioridade em pedidos de orçamento a ateliês parceiros',
    ],
    featuresEn: [
      'Unlimited garments and cloud-synced projects',
      '120 monthly AI credits + unlimited design refinements',
      '2D Smart Fabric Optimizer with printable technical dossiers',
      'Priority quotation turnaround with partner ateliers',
    ],
    active: true,
  },
  {
    id: 'maison_partner',
    name: 'Maison & Ateliê',
    audiencePt: 'Para designers independentes e oficinas de costura',
    audienceEn: 'For independent fashion designers and tailoring studios',
    monthlyPriceEur: null, // Admin configurable
    aiCreditsIncluded: 500,
    featuresPt: [
      'Gestão multi-cliente de inventários têxteis',
      '500 créditos IA + relatórios de sustentabilidade por coleção',
      'Receção direta de pedidos de orçamento no marketplace',
      'Comissões comerciais configuráveis no painel administrativo',
    ],
    featuresEn: [
      'Multi-client textile inventory management',
      '500 AI credits + collection-level circularity reports',
      'Direct incoming quotation requests from marketplace',
      'Configurable commercial commission rates via Admin',
    ],
    active: true,
  },
];

/**
 * Builds the 4-garment User Acceptance Test (UAT) wardrobe:
 * 1. Denim jeans
 * 2. Black skirt
 * 3. White cotton shirt
 * 4. Red sweater
 */
export function buildUatStarterGarments(ownerId: string, language: Language): Garment[] {
  const now = new Date().toISOString();
  const isEn = language === 'en';

  const definitions: Array<{
    id: string;
    namePt: string;
    nameEn: string;
    category: Garment['category'];
    brand: string;
    commercialSize: Garment['commercialSize'];
    mainColorPt: string;
    mainColorEn: string;
    mainColorHex: string;
    secondaryColors: string[];
    condition: Garment['condition'];
    visibleDamagePt: string;
    visibleDamageEn: string;
    fabricType: Garment['fabricType'];
    compositionPt: string;
    compositionEn: string;
    thickness: Garment['thickness'];
    weightGsm: number;
    texturePt: string;
    textureEn: string;
    stretch: Garment['stretch'];
    photoUrl: string;
    measurements: Garment['measurements'];
    silhouettePt: string;
    silhouetteEn: string;
    constructionPt: string[];
    constructionEn: string[];
    fasteningsPt: string[];
    fasteningsEn: string[];
    missingMeasurements: string[];
  }> = [
    {
      id: 'uat-denim-jeans',
      namePt: 'Calças de Ganga Índigo Clássicas',
      nameEn: 'Classic Indigo Raw Denim Jeans',
      category: 'jeans',
      brand: 'Archive Selvedge',
      commercialSize: 'M',
      mainColorPt: 'Azul Índigo Escuro',
      mainColorEn: 'Deep Indigo Blue',
      mainColorHex: '#243B5A',
      secondaryColors: ['Cobre', 'Ocre'],
      condition: 'good',
      visibleDamagePt: 'Ligeiro desgaste na bainha inferior (5 cm)',
      visibleDamageEn: 'Minor cuff wear at bottom hem (5 cm)',
      fabricType: 'denim',
      compositionPt: '98% Algodão, 2% Elastano (Confirmado)',
      compositionEn: '98% Cotton, 2% Elastane (Confirmed)',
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
      id: 'uat-black-skirt',
      namePt: 'Saia Midi Plissada Preta',
      nameEn: 'Tailored Pleated Black Midi Skirt',
      category: 'skirt',
      brand: 'Maison Nord',
      commercialSize: 'M',
      mainColorPt: 'Preto Mate',
      mainColorEn: 'Matte Charcoal Black',
      mainColorHex: '#1C1C1E',
      secondaryColors: [],
      condition: 'excellent',
      visibleDamagePt: 'Sem danos visíveis',
      visibleDamageEn: 'No visible damage',
      fabricType: 'wool',
      compositionPt: '70% Lã Fria, 30% Poliéster',
      compositionEn: '70% Virgin Wool, 30% Polyester',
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
      id: 'uat-white-shirt',
      namePt: 'Camisa Branca de Algodão Popelina',
      nameEn: 'Crisp White Cotton Poplin Shirt',
      category: 'shirt',
      brand: 'Atelier Lisboa',
      commercialSize: 'M',
      mainColorPt: 'Branco Marfim',
      mainColorEn: 'Crisp Ivory White',
      mainColorHex: '#F7F5F0',
      secondaryColors: ['Madrepérola'],
      condition: 'excellent',
      visibleDamagePt: 'Sem manchas nem rasgões',
      visibleDamageEn: 'No stains or tears',
      fabricType: 'cotton',
      compositionPt: '100% Algodão Orgânico Popelina',
      compositionEn: '100% Organic Cotton Poplin',
      thickness: 'light',
      weightGsm: 140,
      texturePt: 'Popelina lisa de toque seco e estruturado',
      textureEn: 'Crisp smooth cotton poplin',
      stretch: 'none',
      photoUrl: STUDIO_ASSETS.whiteShirt,
      measurements: { lengthCm: 70, widthCm: 54, chestCm: 100, sleeveLengthCm: 60, provenance: 'physically_measured' },
      silhouettePt: 'Camisa clássica de corte direito',
      silhouetteEn: 'Classic tailored button-down',
      constructionPt: ['Colarinho estruturado', 'Carcela frontal', 'Punhos franceses duplos', 'Encaixe duplo nas costas'],
      constructionEn: ['Structured collar', 'Front button placket', 'Double cuffs', 'Double back yoke'],
      fasteningsPt: ['8 botões em madrepérola'],
      fasteningsEn: ['8 mother-of-pearl buttons'],
      missingMeasurements: [],
    },
    {
      id: 'uat-red-sweater',
      namePt: 'Camisola Vermelha de Lã Merino Canelada',
      nameEn: 'Crimson Ribbed Merino Wool Sweater',
      category: 'sweater',
      brand: 'Serra Knitwear',
      commercialSize: 'M',
      mainColorPt: 'Vermelho Carmesim',
      mainColorEn: 'Deep Crimson Red',
      mainColorHex: '#8E1F2A',
      secondaryColors: [],
      condition: 'good',
      visibleDamagePt: 'Pequeno puxão na manga esquerda (recuperável para detalhes)',
      visibleDamageEn: 'Small snag on left sleeve (ideal for trim details)',
      fabricType: 'wool',
      compositionPt: '100% Lã Merino Fina',
      compositionEn: '100% Fine Merino Wool',
      thickness: 'medium',
      weightGsm: 290,
      texturePt: 'Malha canelada vertical com boa recuperação elástica',
      textureEn: 'Vertical ribbed knit with responsive recovery',
      stretch: 'high',
      photoUrl: STUDIO_ASSETS.redSweater,
      measurements: { lengthCm: 62, widthCm: 50, provenance: 'ai_estimated' },
      silhouettePt: 'Camisola de gola redonda ajustada',
      silhouetteEn: 'Crewneck ribbed knit pullover',
      constructionPt: ['Malha tubular canelada', 'Gola, punhos e cós em canelado duplo'],
      constructionEn: ['Ribbed knit body', 'Double-ribbed collar, cuffs, and hem'],
      fasteningsPt: ['Sem fechos (enfiar pela cabeça)'],
      fasteningsEn: ['Pullover (no fastenings)'],
      missingMeasurements: ['chestCm'],
    },
  ];

  return definitions.map((d) => {
    const panels = decomposeGarmentPanels({
      garmentId: d.id,
      garmentName: isEn ? d.nameEn : d.namePt,
      category: d.category,
      commercialSize: d.commercialSize,
      fabricType: d.fabricType,
      mainColor: isEn ? d.mainColorEn : d.mainColorPt,
      mainColorHex: d.mainColorHex,
      stretch: d.stretch,
      condition: d.condition,
      lengthCm: d.measurements.lengthCm,
      widthCm: d.measurements.widthCm,
      provenance: d.measurements.provenance,
      language,
    });
    const summary = summarizeGarmentRecovery(panels);

    return {
      id: d.id,
      ownerId,
      name: isEn ? d.nameEn : d.namePt,
      category: d.category,
      brand: d.brand,
      commercialSize: d.commercialSize,
      mainColor: isEn ? d.mainColorEn : d.mainColorPt,
      mainColorHex: d.mainColorHex,
      secondaryColors: d.secondaryColors,
      condition: d.condition,
      visibleDamage: isEn ? d.visibleDamageEn : d.visibleDamagePt,
      stains: isEn ? 'None' : 'Nenhuma',
      existingModifications: isEn ? 'None' : 'Nenhuma',
      fabricType: d.fabricType,
      composition: isEn ? d.compositionEn : d.compositionPt,
      thickness: d.thickness,
      weightGsm: d.weightGsm,
      texture: isEn ? d.textureEn : d.texturePt,
      stretch: d.stretch,
      photos: [
        {
          id: `${d.id}-front`,
          angle: 'front',
          url: d.photoUrl,
          caption: isEn ? 'Studio front view' : 'Vista frontal em estúdio',
          uploadedAt: now,
        },
      ],
      measurements: d.measurements,
      aiAnalysis: {
        silhouette: isEn ? d.silhouetteEn : d.silhouettePt,
        visibleConstruction: isEn ? d.constructionEn : d.constructionPt,
        detectedFastenings: isEn ? d.fasteningsEn : d.fasteningsPt,
        reusableSections: panels.map((p) => p.name),
        missingMeasurements: d.missingMeasurements,
        confidenceNote: isEn
          ? 'Visual structure detected; textile composition and cm dimensions confirmed where measured.'
          : 'Estrutura visual detetada; composição têxtil e medidas em cm confirmadas quando medidas fisicamente.',
        analyzedAt: now,
      },
      recoveredPanels: panels,
      ...summary,
      disassemblyConfirmed: false,
      provenance: d.measurements.provenance,
      createdAt: now,
      updatedAt: now,
    };
  });
}

/**
 * Default design brief matching the Master Prompt UAT scenario.
 */
export function buildDefaultDesignBrief(garmentIds: string[], language: Language): DesignBrief {
  return {
    selectedGarmentIds: garmentIds,
    targetCategory: 'dress',
    styles: ['rock', 'elegant'],
    preferredColors: language === 'en' ? 'Indigo, matte black, crisp white, crimson accent' : 'Índigo, preto mate, branco marfim e detalhe carmesim',
    silhouette: language === 'en' ? 'Fitted corset waist with asymmetrical midi drape' : 'Cintura espartilhada marcada com saia midi assimétrica',
    length: 'midi',
    neckline: language === 'en' ? 'Asymmetrical architectural lapel' : 'Decote assimétrico com lapela arquitetónica',
    sleeveType: language === 'en' ? 'Sleeveless structured shoulder' : 'Sem mangas com ombro estruturado',
    waistline: language === 'en' ? 'High defined sculpted waist' : 'Cintura subida estruturada',
    fit: 'asymmetrical',
    decorativeDetails: language === 'en' ? 'Contrasting felled denim topstitching and braided crimson wool waist trim' : 'Pespontos de ganga contrastantes e trança carmesim na cintura',
    textureCombinations: language === 'en' ? 'Raw denim twill + pleated suiting wool + crisp cotton poplin + ribbed merino' : 'Sarja de ganga + lã plissada + popelina de algodão + malha merino',
    complexity: 'intermediate',
    dreamDescription:
      language === 'en'
        ? 'I want a sophisticated rock-style evening dress made from my black skirt, denim jeans, white shirt and red sweater. I want an asymmetrical design, a fitted waist and contrasting textures.'
        : 'Quero um vestido de noite sofisticado de estilo rock feito com a minha saia preta, calças de ganga, camisa branca e camisola vermelha. Quero um desenho assimétrico, cintura marcada e texturas contrastantes.',
  };
}

/**
 * Deterministic showcase concepts used when exploring offline or before live Gemini calls,
 * strictly respecting the actual garments selected.
 */
export function buildSeedRockDressConcepts(garments: Garment[], language: Language): FashionConcept[] {
  const isEn = language === 'en';
  const jeans = garments.find((g) => g.category === 'jeans') ?? garments[0];
  const skirt = garments.find((g) => g.category === 'skirt') ?? garments[1] ?? garments[0];
  const shirt = garments.find((g) => g.category === 'shirt') ?? garments[2] ?? garments[0];
  const sweater = garments.find((g) => g.category === 'sweater') ?? garments[3] ?? garments[0];

  const palette = [
    jeans?.mainColorHex ?? '#243B5A',
    skirt?.mainColorHex ?? '#1C1C1E',
    shirt?.mainColorHex ?? '#F7F5F0',
    sweater?.mainColorHex ?? '#8E1F2A',
  ];

  return [
    {
      id: 'concept-nocturne-rock',
      name: isEn ? 'Nocturne Corset Rock Evening Dress' : 'Vestido de Noite Rock Corpete Nocturne',
      description: isEn
        ? 'An architectural rock-couture evening gown uniting a boned indigo denim bodice cut from the jeans legs, a dramatic asymmetrical pleated black wool skirt, an angled crisp white cotton shirt lapel, and a hand-braided crimson merino waist cord.'
        : 'Vestido de noite rock-couture arquitetónico que une um corpete estruturado em ganga índigo cortado das pernas das calças, saia assimétrica em lã preta plissada, lapela oblíqua da camisa branca de algodão e cordão trançado carmesim na cintura.',
      style: 'rock',
      silhouette: isEn ? 'Sculpted corset bodice + asymmetrical pleated midi skirt' : 'Corpete esculpido + saia midi plissada assimétrica',
      validationStage: 'preliminary_technical',
      materialsUsed: [jeans?.name, skirt?.name, shirt?.name, sweater?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: jeans?.id ?? 'uat-denim-jeans',
          garmentName: jeans?.name ?? 'Calças de Ganga',
          fabricType: jeans?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Front & back leg panels', 'Waistband facing'] : ['Painéis das pernas frontais e traseiras', 'Vista do cós'],
          roleInDesign: isEn ? 'Structured 6-panel fitted corset bodice' : 'Corpete ajustado estruturado de 6 recortes',
          estimatedAreaCm2: 3400,
        },
        {
          garmentId: skirt?.id ?? 'uat-black-skirt',
          garmentName: skirt?.name ?? 'Saia Preta',
          fabricType: skirt?.fabricType ?? 'wool',
          colorHex: palette[1],
          sectionsUsed: isEn ? ['Front pleated skirt panel', 'Back pleated skirt panel'] : ['Painel frontal plissado', 'Painel traseiro plissado'],
          roleInDesign: isEn ? 'Asymmetrical flowing midi evening skirt' : 'Saia midi assimétrica fluida de noite',
          estimatedAreaCm2: 6400,
        },
        {
          garmentId: shirt?.id ?? 'uat-white-shirt',
          garmentName: shirt?.name ?? 'Camisa Branca',
          fabricType: shirt?.fabricType ?? 'cotton',
          colorHex: palette[2],
          sectionsUsed: isEn ? ['Front placket panel', 'Collar stand & lapel'] : ['Painel frontal com carcela', 'Colarinho e lapela'],
          roleInDesign: isEn ? 'Architectural asymmetrical white lapel & interior facing' : 'Lapela assimétrica branca arquitetónica e forro do corpete',
          estimatedAreaCm2: 1900,
        },
        {
          garmentId: sweater?.id ?? 'uat-red-sweater',
          garmentName: sweater?.name ?? 'Camisola Vermelha',
          fabricType: sweater?.fabricType ?? 'wool',
          colorHex: palette[3],
          sectionsUsed: isEn ? ['Ribbed trims & sleeve strips'] : ['Canelados e tiras das mangas'],
          roleInDesign: isEn ? 'Braided crimson waist belt & rock contrast piping' : 'Cinto trançado carmesim na cintura e vivo contrastante',
          estimatedAreaCm2: 750,
        },
      ],
      patternPieces: [
        {
          id: 'pp-bodice-center-f',
          name: isEn ? 'Center Front Corset Panel' : 'Centro Frente do Corpete',
          quantity: 2,
          widthCm: 14,
          heightCm: 36,
          seamAllowanceCm: 1.5,
          requiredMaterial: jeans?.fabricType ?? 'denim',
          sourceGarmentId: jeans?.id ?? 'uat-denim-jeans',
          sourceGarmentName: jeans?.name ?? 'Calças de Ganga',
          grainLocked: true,
          stretchRequired: 'none',
          notes: isEn ? 'Cut along straight grain of front jeans legs' : 'Cortar no fio direito das pernas frontais',
        },
        {
          id: 'pp-bodice-side-f',
          name: isEn ? 'Side Front Corset Panel' : 'Lateral Frente do Corpete',
          quantity: 2,
          widthCm: 13,
          heightCm: 34,
          seamAllowanceCm: 1.5,
          requiredMaterial: jeans?.fabricType ?? 'denim',
          sourceGarmentId: jeans?.id ?? 'uat-denim-jeans',
          sourceGarmentName: jeans?.name ?? 'Calças de Ganga',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-bodice-back',
          name: isEn ? 'Back Corset Panels' : 'Painéis Traseiros do Corpete',
          quantity: 2,
          widthCm: 16,
          heightCm: 32,
          seamAllowanceCm: 1.5,
          requiredMaterial: jeans?.fabricType ?? 'denim',
          sourceGarmentId: jeans?.id ?? 'uat-denim-jeans',
          sourceGarmentName: jeans?.name ?? 'Calças de Ganga',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-skirt-front',
          name: isEn ? 'Asymmetrical Front Skirt Drape' : 'Saia Frontal Assimétrica',
          quantity: 1,
          widthCm: 52,
          heightCm: 62,
          seamAllowanceCm: 1.5,
          requiredMaterial: skirt?.fabricType ?? 'wool',
          sourceGarmentId: skirt?.id ?? 'uat-black-skirt',
          sourceGarmentName: skirt?.name ?? 'Saia Preta',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-skirt-back',
          name: isEn ? 'Back Pleated Skirt Panel' : 'Saia Traseira Plissada',
          quantity: 1,
          widthCm: 52,
          heightCm: 64,
          seamAllowanceCm: 1.5,
          requiredMaterial: skirt?.fabricType ?? 'wool',
          sourceGarmentId: skirt?.id ?? 'uat-black-skirt',
          sourceGarmentName: skirt?.name ?? 'Saia Preta',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-asym-lapel',
          name: isEn ? 'Sculpted Asymmetric Lapel' : 'Lapela Assimétrica Esculpida',
          quantity: 2,
          widthCm: 16,
          heightCm: 38,
          seamAllowanceCm: 1.5,
          requiredMaterial: shirt?.fabricType ?? 'cotton',
          sourceGarmentId: shirt?.id ?? 'uat-white-shirt',
          sourceGarmentName: shirt?.name ?? 'Camisa Branca',
          grainLocked: false,
          stretchRequired: 'none',
        },
        {
          id: 'pp-waist-braid',
          name: isEn ? 'Braided Crimson Waist Trim' : 'Trança Carmesim da Cintura',
          quantity: 3,
          widthCm: 6,
          heightCm: 44,
          seamAllowanceCm: 1.0,
          requiredMaterial: sweater?.fabricType ?? 'wool',
          sourceGarmentId: sweater?.id ?? 'uat-red-sweater',
          sourceGarmentName: sweater?.name ?? 'Camisola Vermelha',
          grainLocked: false,
          stretchRequired: 'low',
        },
      ],
      additionalMaterials: isEn
        ? ['Concealed black back zipper (45 cm)', 'Fusible woven interfacing for lapel', 'Heavyweight topstitching thread', 'Cotton bodice lining']
        : ['Fecho invisível preto nas costas (45 cm)', 'Entretela termocolante para a lapela', 'Linha grossa de pesponto', 'Forro de algodão para o corpete'],
      cuttingInstructions: isEn
        ? [
            'Unpick outer felled seams of the denim jeans and steam flat before chalk marking.',
            'Align all 6 corset bodice pieces strictly along the vertical denim twill grain.',
            'Preserve original knife pleats on the black skirt while trimming an asymmetrical diagonal hem.',
            'Cut two mirrored lapel pieces from the white shirt back panel and apply medium fusible interfacing.',
            'Cut three 6 cm knitted strips from the red sweater body and braid tightly with stabilizing tape inside.',
          ]
        : [
            'Desmanche as costuras laterais duplas das calças de ganga e passe a vapor antes de riscar com giz.',
            'Alinhe os 6 recortes do corpete rigorosamente no fio direito da sarja de ganga.',
            'Preserve as pregas originais da saia preta ao recortar a bainha diagonal assimétrica.',
            'Corte duas lapelas espelhadas a partir das costas da camisa branca e aplique entretela média.',
            'Corte três tiras de 6 cm da malha vermelha e entrançe com fita estabilizadora interior.',
          ],
      sewingSequence: isEn
        ? [
            '01. Stitch denim corset princess seams with 1.5 cm allowance, press open, and add double rock topstitching.',
            '02. Assemble interfaced white poplin lapel, turn right-side out, understitch, and baste to right neckline.',
            '03. Line bodice with cotton poplin remnant from the white shirt for clean couture interior.',
            '04. Join asymmetrical pleated black wool skirt panels at side seams, leaving center back open for zipper.',
            '05. Attach structured denim bodice to black skirt at waistline with stay-tape reinforcement.',
            '06. Insert 45 cm concealed back zipper and hand-tack the braided crimson merino waist cord.',
          ]
        : [
            '01. Costure os recortes princesa do corpete de ganga com 1,5 cm de margem, abra a ferro e pesponte.',
            '02. Monte a lapela de popelina branca entretelada, vire do direito, faça subpesponto e alinhave no decote direito.',
            '03. Forre o corpete com sobra de algodão branco da camisa para acabamento interior de alta-costura.',
            '04. Una os painéis da saia preta plissada nas laterais, deixando o centro costas aberto para o fecho.',
            '05. Una o corpete de ganga à saia preta na linha da cintura com fita de reforço.',
            '06. Aplique o fecho invisível de 45 cm nas costas e fixe manualmente o cordão trançado carmesim.',
          ],
      assemblyNotes: isEn
        ? 'Use a 100/16 jeans needle for denim seams and switch to 80/12 universal needle for wool pleats and cotton poplin.'
        : 'Utilize agulha 100/16 para ganga nas costuras do corpete e mude para agulha universal 80/12 na lã e popelina.',
      estimatedLaborHours: 5.5,
      complexity: 'intermediate',
      previewImageUrl: STUDIO_ASSETS.rockEveningDress,
      paletteHexes: palette,
      refinementHistory: [],
    },
    {
      id: 'concept-velvet-rebel',
      name: isEn ? 'Sovereign Paneled Tuxedo Gown' : 'Vestido Smoking em Painéis Sovereign',
      description: isEn
        ? 'A sharp tailored tuxedo-inspired rock dress featuring a structured black wool bodice framed by white cotton shawl lapels, indigo denim hip basque panels, and crimson ribbed cuffs repurposed as sculptural shoulder straps.'
        : 'Vestido rock inspirado em smoking de alfaiataria com corpete em lã preta emoldurado por lapelas brancas de algodão, basque de anca em ganga índigo e canelados carmesim reaproveitados em alças esculturais.',
      style: 'elegant',
      silhouette: isEn ? 'Tailored tuxedo column with denim peplum basque' : 'Coluna de alfaiataria com basque em ganga',
      validationStage: 'preliminary_technical',
      materialsUsed: [skirt?.name, jeans?.name, shirt?.name, sweater?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: skirt?.id ?? 'uat-black-skirt',
          garmentName: skirt?.name ?? 'Saia Preta',
          fabricType: skirt?.fabricType ?? 'wool',
          colorHex: palette[1],
          sectionsUsed: isEn ? ['Front & back wool panels'] : ['Painéis frontal e traseiro de lã'],
          roleInDesign: isEn ? 'Sleek column skirt & lower bodice' : 'Saia coluna elegante e base do corpete',
          estimatedAreaCm2: 6100,
        },
        {
          garmentId: jeans?.id ?? 'uat-denim-jeans',
          garmentName: jeans?.name ?? 'Calças de Ganga',
          fabricType: jeans?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Upper leg panels', 'Waistband'] : ['Partes superiores das pernas', 'Cós'],
          roleInDesign: isEn ? 'Sculpted peplum hip basque & back corset belt' : 'Basque estruturada na anca e faixa traseira',
          estimatedAreaCm2: 2900,
        },
        {
          garmentId: shirt?.id ?? 'uat-white-shirt',
          garmentName: shirt?.name ?? 'Camisa Branca',
          fabricType: shirt?.fabricType ?? 'cotton',
          colorHex: palette[2],
          sectionsUsed: isEn ? ['Front panels & collar'] : ['Frentes e colarinho'],
          roleInDesign: isEn ? 'Crisp tuxedo V-lapels & button detailing' : 'Lapelas em V estilo smoking e detalhes de botões',
          estimatedAreaCm2: 2200,
        },
      ],
      patternPieces: [
        {
          id: 'pp-tux-skirt-f',
          name: isEn ? 'Column Front Skirt' : 'Saia Coluna Frontal',
          quantity: 1,
          widthCm: 48,
          heightCm: 64,
          seamAllowanceCm: 1.5,
          requiredMaterial: skirt?.fabricType ?? 'wool',
          sourceGarmentId: skirt?.id ?? 'uat-black-skirt',
          sourceGarmentName: skirt?.name ?? 'Saia Preta',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-tux-skirt-b',
          name: isEn ? 'Column Back Skirt' : 'Saia Coluna Traseira',
          quantity: 1,
          widthCm: 48,
          heightCm: 64,
          seamAllowanceCm: 1.5,
          requiredMaterial: skirt?.fabricType ?? 'wool',
          sourceGarmentId: skirt?.id ?? 'uat-black-skirt',
          sourceGarmentName: skirt?.name ?? 'Saia Preta',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-tux-basque',
          name: isEn ? 'Denim Peplum Basque' : 'Basque Estruturada em Ganga',
          quantity: 4,
          widthCm: 18,
          heightCm: 28,
          seamAllowanceCm: 1.5,
          requiredMaterial: jeans?.fabricType ?? 'denim',
          sourceGarmentId: jeans?.id ?? 'uat-denim-jeans',
          sourceGarmentName: jeans?.name ?? 'Calças de Ganga',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-tux-lapel',
          name: isEn ? 'White Tuxedo Shawl Lapel' : 'Lapela Smoking Branca',
          quantity: 2,
          widthCm: 18,
          heightCm: 42,
          seamAllowanceCm: 1.5,
          requiredMaterial: shirt?.fabricType ?? 'cotton',
          sourceGarmentId: shirt?.id ?? 'uat-white-shirt',
          sourceGarmentName: shirt?.name ?? 'Camisa Branca',
          grainLocked: false,
          stretchRequired: 'none',
        },
      ],
      additionalMaterials: isEn
        ? ['Invisible zipper (40 cm)', 'Satin bias binding', 'Sew-on metal hooks']
        : ['Fecho invisível (40 cm)', 'Viés de cetim', 'Colchetes metálicos de alfaiataria'],
      cuttingInstructions: isEn
        ? ['Press black skirt pleats flat for sleek column drape.', 'Cut four curved basque panels from indigo denim legs.']
        : ['Passe a vapor as pregas da saia preta para um cair coluna depurado.', 'Corte quatro painéis curvos de basque nas pernas da ganga.'],
      sewingSequence: isEn
        ? ['01. Construct tuxedo lapel and join to column bodice.', '02. Assemble denim basque with topstitched seams.', '03. Attach zipper and crimson shoulder strap accents.']
        : ['01. Construa a lapela de smoking e una ao corpete.', '02. Monte a basque de ganga com costuras pespontadas.', '03. Aplique o fecho e os apontamentos carmesim nos ombros.'],
      assemblyNotes: isEn ? 'Steam-shape shawl lapels over a tailor ham.' : 'Molde as lapelas a vapor sobre almofada de alfaiate.',
      estimatedLaborHours: 6.0,
      complexity: 'couture',
      paletteHexes: palette,
      refinementHistory: [],
    },
    {
      id: 'concept-chiado-avant',
      name: isEn ? 'Chiado Draped Two-Texture Rock Dress' : 'Vestido Rock Drapeado Chiado',
      description: isEn
        ? 'A fluid avant-garde rock evening dress combining a deconstructed white shirt bodice layered under an indigo denim harness belt, flowing black wool skirt with side slit, and crimson merino asymmetric sleeve-cape accent.'
        : 'Vestido de noite rock de vanguarda que combina um corpete desconstruído da camisa branca sob um arnês de cintura em ganga índigo, saia preta fluida com abertura lateral e detalhe assimétrico em malha carmesim.',
      style: 'avant_garde',
      silhouette: isEn ? 'Layered deconstructed shirt bodice + belted harness + slit midi' : 'Corpete desconstruído em camadas + arnês de ganga + saia com racha',
      validationStage: 'preliminary_technical',
      materialsUsed: [shirt?.name, jeans?.name, skirt?.name, sweater?.name].filter(Boolean) as string[],
      originalGarmentIds: garments.map((g) => g.id),
      fabricAllocations: [
        {
          garmentId: shirt?.id ?? 'uat-white-shirt',
          garmentName: shirt?.name ?? 'Camisa Branca',
          fabricType: shirt?.fabricType ?? 'cotton',
          colorHex: palette[2],
          sectionsUsed: isEn ? ['Front, back, and sleeves'] : ['Frentes, costas e mangas'],
          roleInDesign: isEn ? 'Deconstructed off-shoulder shirt bodice' : 'Corpete desconstruído com ombro caído',
          estimatedAreaCm2: 4100,
        },
        {
          garmentId: jeans?.id ?? 'uat-denim-jeans',
          garmentName: jeans?.name ?? 'Calças de Ganga',
          fabricType: jeans?.fabricType ?? 'denim',
          colorHex: palette[0],
          sectionsUsed: isEn ? ['Waistband & upper leg strips'] : ['Cós e faixas superiores das pernas'],
          roleInDesign: isEn ? 'Sculptural rock waist harness with original rivets' : 'Arnês escultural de cintura mantendo rebites originais',
          estimatedAreaCm2: 2100,
        },
        {
          garmentId: skirt?.id ?? 'uat-black-skirt',
          garmentName: skirt?.name ?? 'Saia Preta',
          fabricType: skirt?.fabricType ?? 'wool',
          colorHex: palette[1],
          sectionsUsed: isEn ? ['Full skirt panels with re-shaped side slit'] : ['Painéis completos da saia com abertura lateral'],
          roleInDesign: isEn ? 'Fluid black pleated midi skirt' : 'Saia midi preta plissada com movimento',
          estimatedAreaCm2: 5900,
        },
        {
          garmentId: sweater?.id ?? 'uat-red-sweater',
          garmentName: sweater?.name ?? 'Camisola Vermelha',
          fabricType: sweater?.fabricType ?? 'wool',
          colorHex: palette[3],
          sectionsUsed: isEn ? ['Right sleeve & ribbed hem'] : ['Manga direita e bainha canelada'],
          roleInDesign: isEn ? 'Asymmetrical draped shoulder stole' : 'Estola assimétrica drapeada no ombro',
          estimatedAreaCm2: 1600,
        },
      ],
      patternPieces: [
        {
          id: 'pp-ch-bodice-f',
          name: isEn ? 'Draped Shirt Front Bodice' : 'Corpete Frontal Drapeado',
          quantity: 2,
          widthCm: 22,
          heightCm: 42,
          seamAllowanceCm: 1.5,
          requiredMaterial: shirt?.fabricType ?? 'cotton',
          sourceGarmentId: shirt?.id ?? 'uat-white-shirt',
          sourceGarmentName: shirt?.name ?? 'Camisa Branca',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-ch-harness',
          name: isEn ? 'Denim Waist Harness Belt' : 'Arnês de Cintura em Ganga',
          quantity: 2,
          widthCm: 18,
          heightCm: 40,
          seamAllowanceCm: 1.5,
          requiredMaterial: jeans?.fabricType ?? 'denim',
          sourceGarmentId: jeans?.id ?? 'uat-denim-jeans',
          sourceGarmentName: jeans?.name ?? 'Calças de Ganga',
          grainLocked: false,
          stretchRequired: 'none',
        },
        {
          id: 'pp-ch-skirt-f',
          name: isEn ? 'Slit Front Black Skirt' : 'Saia Preta Frontal com Racha',
          quantity: 1,
          widthCm: 50,
          heightCm: 62,
          seamAllowanceCm: 1.5,
          requiredMaterial: skirt?.fabricType ?? 'wool',
          sourceGarmentId: skirt?.id ?? 'uat-black-skirt',
          sourceGarmentName: skirt?.name ?? 'Saia Preta',
          grainLocked: true,
          stretchRequired: 'none',
        },
        {
          id: 'pp-ch-stole',
          name: isEn ? 'Crimson Merino Shoulder Accent' : 'Detalhe de Ombro em Merino Carmesim',
          quantity: 1,
          widthCm: 24,
          heightCm: 48,
          seamAllowanceCm: 1.5,
          requiredMaterial: sweater?.fabricType ?? 'wool',
          sourceGarmentId: sweater?.id ?? 'uat-red-sweater',
          sourceGarmentName: sweater?.name ?? 'Camisola Vermelha',
          grainLocked: false,
          stretchRequired: 'low',
        },
      ],
      additionalMaterials: isEn
        ? ['2 matte black metal D-rings', 'Polyester sewing thread', 'Concealed side zipper (35 cm)']
        : ['2 argolas metálicas preto mate em D', 'Linha de costura poliéster', 'Fecho invisível lateral (35 cm)'],
      cuttingInstructions: isEn
        ? ['Retain original shirt button placket down center front.', 'Repurpose jeans waistband and rivets directly into harness belt.']
        : ['Mantenha a carcela original da camisa no centro frente.', 'Reaproveite o cós e rebites da ganga diretamente no arnês de cintura.'],
      sewingSequence: isEn
        ? ['01. Reshape white shirt shoulders and dart waist.', '02. Attach pleated black skirt at waist seam.', '03. Construct detachable denim waist harness with D-rings and finish crimson shoulder drape.']
        : ['01. Reconfigure os ombros da camisa branca e crie pinças na cintura.', '02. Una a saia preta plissada na linha da cintura.', '03. Construa o arnês removível em ganga com argolas em D e aplique o drapeado carmesim.'],
      assemblyNotes: isEn ? 'Modular harness can also be styled separately.' : 'O arnês modular também pode ser usado em separado.',
      estimatedLaborHours: 4.5,
      complexity: 'simple',
      paletteHexes: palette,
      refinementHistory: [],
    },
  ];
}
