export type Language = 'pt-PT' | 'en';

export type GarmentCategory =
  | 'jeans'
  | 'trousers'
  | 'skirt'
  | 'dress'
  | 'shirt'
  | 'tshirt'
  | 'sweater'
  | 'jacket'
  | 'coat'
  | 'blouse'
  | 'top'
  | 'corset'
  | 'other';

export type TargetGarmentCategory =
  | 'dress'
  | 'skirt'
  | 'jacket'
  | 'coat'
  | 'trousers'
  | 'top'
  | 'shirt'
  | 'corset'
  | 'two_piece'
  | 'custom';

export type FashionStyle =
  | 'rock'
  | 'punk'
  | 'gothic'
  | 'elegant'
  | 'luxury'
  | 'party'
  | 'vintage'
  | 'bohemian'
  | 'minimalist'
  | 'casual'
  | 'streetwear'
  | 'avant_garde'
  | 'romantic'
  | 'futuristic';

export type FabricType =
  | 'denim'
  | 'cotton'
  | 'linen'
  | 'wool'
  | 'polyester'
  | 'silk'
  | 'leather'
  | 'elastane'
  | 'mixed';

export type GarmentCondition = 'excellent' | 'good' | 'fair' | 'worn';

export type StretchLevel = 'none' | 'low' | 'medium' | 'high';

export type FabricThickness = 'light' | 'medium' | 'heavy';

export type DataProvenance =
  | 'visually_detected'
  | 'ai_estimated'
  | 'user_confirmed'
  | 'physically_measured';

export type PhotoAngle =
  | 'front'
  | 'back'
  | 'side'
  | 'fabric_closeup'
  | 'seams'
  | 'pockets'
  | 'fastenings'
  | 'disassembled';

export interface GarmentPhoto {
  id: string;
  angle: PhotoAngle;
  url: string;
  caption?: string;
  uploadedAt: string;
}

export interface GarmentMeasurements {
  lengthCm?: number;
  widthCm?: number;
  waistCm?: number;
  chestCm?: number;
  sleeveLengthCm?: number;
  hemWidthCm?: number;
  provenance: DataProvenance;
}

export interface RecoveredPanel {
  id: string;
  garmentId: string;
  garmentName: string;
  name: string;
  sectionType: string;
  shape: 'rectangle' | 'trapezoid' | 'curved' | 'irregular';
  lengthCm: number;
  widthCm: number;
  grossAreaCm2: number;
  usableAreaCm2: number;
  material: FabricType;
  color: string;
  colorHex: string;
  grainDirection: 'vertical' | 'horizontal' | 'bias' | 'knit_course';
  stretch: StretchLevel;
  damagePercent: number;
  usability: 'high' | 'medium' | 'trim_only' | 'unusable';
  provenance: DataProvenance;
  confirmedDisassembled: boolean;
}

export interface Garment {
  id: string;
  ownerId: string;
  name: string;
  category: GarmentCategory;
  brand?: string;
  commercialSize: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'Other';
  mainColor: string;
  mainColorHex: string;
  secondaryColors: string[];
  condition: GarmentCondition;
  visibleDamage: string;
  stains: string;
  existingModifications: string;
  fabricType: FabricType;
  composition: string;
  thickness: FabricThickness;
  weightGsm?: number;
  texture: string;
  stretch: StretchLevel;
  photos: GarmentPhoto[];
  measurements: GarmentMeasurements;
  aiAnalysis?: {
    silhouette: string;
    visibleConstruction: string[];
    detectedFastenings: string[];
    reusableSections: string[];
    missingMeasurements: string[];
    confidenceNote: string;
    analyzedAt: string;
  };
  recoveredPanels: RecoveredPanel[];
  originalAreaCm2: number;
  estimatedRecoverableAreaCm2: number;
  confirmedRecoveredAreaCm2: number;
  usableCuttingAreaCm2: number;
  disassemblyConfirmed: boolean;
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialInventoryItem {
  id: string;
  ownerId: string;
  garmentId: string;
  garmentName: string;
  panelId: string;
  panelName: string;
  material: FabricType;
  color: string;
  colorHex: string;
  lengthCm: number;
  widthCm: number;
  grainDirection: 'vertical' | 'horizontal' | 'bias' | 'knit_course';
  stretch: StretchLevel;
  totalAreaCm2: number;
  reservedAreaCm2: number;
  consumedAreaCm2: number;
  remainingAreaCm2: number;
  associatedProjectIds: string[];
  provenance: DataProvenance;
  updatedAt: string;
}

export interface DesignBrief {
  selectedGarmentIds: string[];
  targetCategory: TargetGarmentCategory;
  styles: FashionStyle[];
  preferredColors: string;
  silhouette: string;
  length: 'mini' | 'midi' | 'maxi' | 'cropped' | 'standard';
  neckline: string;
  sleeveType: string;
  waistline: string;
  fit: 'fitted' | 'tailored' | 'relaxed' | 'structured' | 'asymmetrical';
  decorativeDetails: string;
  textureCombinations: string;
  complexity: 'simple' | 'intermediate' | 'couture';
  dreamDescription: string;
}

export type ValidationStage =
  | 'creative_inspiration'
  | 'preliminary_technical'
  | 'technically_evaluated'
  | 'production_ready';

export type FeasibilityStatus =
  | 'FEASIBLE'
  | 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
  | 'NOT_FEASIBLE';

export interface PatternPiece {
  id: string;
  name: string;
  quantity: number;
  widthCm: number;
  heightCm: number;
  seamAllowanceCm: number;
  requiredMaterial: FabricType;
  sourceGarmentId: string;
  sourceGarmentName: string;
  grainLocked: boolean;
  stretchRequired: StretchLevel;
  notes?: string;
}

export interface FabricAllocation {
  garmentId: string;
  garmentName: string;
  fabricType: FabricType;
  colorHex: string;
  sectionsUsed: string[];
  roleInDesign: string;
  estimatedAreaCm2: number;
}

export interface CuttingPlacement {
  pieceId: string;
  pieceName: string;
  instanceIndex: number;
  panelId: string;
  panelName: string;
  garmentName: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  rotated: boolean;
  colorHex: string;
}

export interface PanelCuttingLayout {
  panelId: string;
  panelName: string;
  garmentName: string;
  material: FabricType;
  colorHex: string;
  panelWidthCm: number;
  panelHeightCm: number;
  grainDirection: string;
  placements: CuttingPlacement[];
  usedAreaCm2: number;
  panelAreaCm2: number;
  utilizationPercent: number;
}

export interface UnplacedPiece {
  pieceId: string;
  pieceName: string;
  requiredWidthCm: number;
  requiredHeightCm: number;
  requiredMaterial: FabricType;
  reason: string;
}

export interface FeasibilityReport {
  status: FeasibilityStatus;
  summary: string;
  totalRequiredAreaCm2: number;
  totalAvailableAreaCm2: number;
  totalAllocatedAreaCm2: number;
  remainingUsableAreaCm2: number;
  cuttingLossAreaCm2: number;
  utilizationPercent: number;
  materialCompatibilityIssues: string[];
  technicalLimitations: string[];
  recommendedModifications: string[];
  alternativeDesigns: string[];
  additionalMaterialsNeeded: string[];
  panelLayouts: PanelCuttingLayout[];
  unplacedPieces: UnplacedPiece[];
  calculatedAt: string;
}

export interface FashionConcept {
  id: string;
  name: string;
  description: string;
  style: FashionStyle;
  silhouette: string;
  validationStage: ValidationStage;
  materialsUsed: string[];
  originalGarmentIds: string[];
  fabricAllocations: FabricAllocation[];
  patternPieces: PatternPiece[];
  additionalMaterials: string[];
  sewingSequence: string[];
  cuttingInstructions: string[];
  assemblyNotes: string;
  estimatedLaborHours: number;
  complexity: 'simple' | 'intermediate' | 'couture';
  previewImageUrl?: string;
  paletteHexes: string[];
  refinementHistory: string[];
  feasibilityReport?: FeasibilityReport;
}

export interface BodyMeasurements {
  bustCm: number;
  waistCm: number;
  hipsCm: number;
  shoulderWidthCm: number;
  heightCm: number;
  armLengthCm: number;
  inseamCm: number;
  easePreference: 'close' | 'standard' | 'relaxed';
}

export interface CostAssumptions {
  tailorHourlyRateEur: number;
  additionalFabricEurPerM2: number;
  liningEur: number;
  threadEur: number;
  zipperAndFasteningsEur: number;
  decorativeTrimsEur: number;
  atelierServiceFeeEur: number;
  deliveryEur: number;
  platformFeePercent: number;
  vatPercent: number;
}

export interface CostBreakdown {
  productionMode: 'diy' | 'atelier';
  priceStage: 'estimated' | 'user_adjusted' | 'confirmed_quotation' | 'paid';
  recoveredMaterialsEur: number;
  additionalFabricEur: number;
  accessoriesAndFindingsEur: number;
  laborHours: number;
  laborEur: number;
  productionServiceEur: number;
  deliveryEur: number;
  platformFeeEur: number;
  subtotalEur: number;
  taxesEur: number;
  finalPriceEur: number;
  currency: 'EUR';
  notes: string;
}

export interface SustainabilityMetrics {
  garmentsReusedCount: number;
  recoveredFabricM2: number;
  fabricUsedM2: number;
  remainingUsableM2: number;
  estimatedTextileWasteAvoidedKg: number;
  additionalMaterialsCount: number;
  isConfirmedMeasurement: boolean;
}

export interface DesignProject {
  id: string;
  ownerId: string;
  title: string;
  brief: DesignBrief;
  concepts: FashionConcept[];
  selectedConceptId: string;
  validationStage: ValidationStage;
  feasibilityReport?: FeasibilityReport;
  costEstimateDiy?: CostBreakdown;
  costEstimateAtelier?: CostBreakdown;
  costAssumptions: CostAssumptions;
  sustainability: SustainabilityMetrics;
  bodyMeasurements?: BodyMeasurements;
  materialsReserved: boolean;
  materialsConsumed: boolean;
  isFavorite: boolean;
  status: 'draft' | 'evaluated' | 'quotation_requested' | 'in_production' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAtelier {
  id: string;
  name: string;
  city: string;
  specialties: string[];
  hourlyRateEur: number;
  leadTimeDays: number;
  rating: number;
  completedProjects: number;
  bioPt: string;
  bioEn: string;
  verified: boolean;
}

export interface Quotation {
  id: string;
  ownerId: string;
  projectId: string;
  projectTitle: string;
  atelierId: string;
  atelierName: string;
  requestedAt: string;
  estimatedTotalEur: number;
  quotedTotalEur: number;
  leadTimeDays: number;
  status: 'requested' | 'quoted' | 'approved' | 'declined';
  notes: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  ownerId: string;
  projectId: string;
  projectTitle: string;
  quotationId: string;
  atelierId: string;
  atelierName: string;
  totalPriceEur: number;
  paymentStatus: 'pending_gateway_config' | 'awaiting_payment' | 'paid';
  productionStatus:
    | 'confirmed'
    | 'awaiting_garments'
    | 'disassembly'
    | 'cutting'
    | 'sewing'
    | 'quality_check'
    | 'shipped'
    | 'delivered';
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  type: 'info' | 'success' | 'warning';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface CreditTransaction {
  id: string;
  ownerId: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  audiencePt: string;
  audienceEn: string;
  monthlyPriceEur: number | null; // null = configurable by admin
  aiCreditsIncluded: number;
  featuresPt: string[];
  featuresEn: string[];
  active: boolean;
}

export interface PlatformConfig {
  id: string;
  brandName: string;
  defaultHourlyRateEur: number;
  defaultVatPercent: number;
  defaultPlatformFeePercent: number;
  defaultDeliveryEur: number;
  paymentGatewayConfigured: boolean;
  paymentProviderName: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  preferredLanguage: Language;
  role: 'customer' | 'admin';
  aiCredits: number;
  planId: string;
  gdprConsent: boolean;
  gdprConsentAt?: string;
  bodyMeasurements: BodyMeasurements;
  createdAt: string;
  updatedAt: string;
}

export type StudioSection =
  | 'dashboard'
  | 'wardrobe'
  | 'add_garment'
  | 'materials'
  | 'designer'
  | 'creations'
  | 'patterns'
  | 'cost_estimator'
  | 'atelier'
  | 'orders'
  | 'account'
  | 'settings'
  | 'admin';
