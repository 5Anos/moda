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
  | 'fabric_remnant'
  | 'other';

export type TargetGarmentCategory =
  | 'dress'
  | 'skirt'
  | 'trousers'
  | 'jacket'
  | 'coat'
  | 'shirt'
  | 'blouse'
  | 'top'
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
  | 'mixed'
  | 'unknown';

export type GarmentCondition = 'excellent' | 'good' | 'fair' | 'worn';

export type StretchLevel = 'none' | 'low' | 'medium' | 'high';

export type FabricThickness = 'light' | 'medium' | 'heavy';

export type DataProvenance =
  | 'standard_size_estimate'
  | 'visually_detected'
  | 'ai_estimated'
  | 'user_reported_garment'
  | 'user_confirmed'
  | 'physically_measured';

export type CommercialSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL' | 'Other' | 'Unknown';
export type SizingProfile = 'womenswear' | 'menswear' | 'unisex';
export type TargetFit = 'fitted' | 'regular' | 'relaxed' | 'oversized';

export type PhotoAngle =
  | 'front'
  | 'back'
  | 'side'
  | 'fabric_closeup'
  | 'seams'
  | 'pockets'
  | 'fastenings'
  | 'damage_detail'
  | 'disassembled';

/**
 * TEMPORARY MEMORY-ONLY PHOTOGRAPH.
 * Never persisted to Firestore, Firebase Storage, localStorage, or IndexedDB.
 * Revoked via URL.revokeObjectURL on removal, session discard, acceptance, or sign-out.
 */
export interface TempSourcePhoto {
  id: string;
  angle: PhotoAngle;
  /** Temporary browser Object URL (blob:...) or bundled demo preview path */
  objectUrl: string;
  /** Compressed in-memory data URL used transiently ONLY for internal Atelier Reverie visual analysis */
  transientDataUrl?: string;
  mimeType: string;
  sizeBytes: number;
  widthPx?: number;
  heightPx?: number;
  caption?: string;
  addedAt: string;
}

/** 1. Source Garment Physical Measurements (flat garment before disassembly) */
export interface SourceGarmentMeasurements {
  lengthCm?: number;
  widthCm?: number;
  waistCm?: number;
  chestCm?: number;
  sleeveLengthCm?: number;
  hemWidthCm?: number;
  provenance: DataProvenance;
}

/** Mandatory 4-tier individual component usability classification */
export type PanelUsabilityClassification =
  | 'full_panel'
  | 'partial_use'
  | 'details_only'
  | 'unusable';

export type PanelComponentLocation =
  | 'front'
  | 'back'
  | 'left_sleeve'
  | 'right_sleeve'
  | 'neckline'
  | 'waist'
  | 'hem'
  | 'pocket'
  | 'interior'
  | 'placket_cuff'
  | 'leg_front_left'
  | 'leg_front_right'
  | 'leg_back_left'
  | 'leg_back_right'
  | 'other';

export interface Point2D {
  x: number;
  y: number;
}

export interface DamageRegion {
  id: string;
  kind: 'hole' | 'stain' | 'worn' | 'tear' | 'seam_damage' | 'print_avoid';
  locationLabel: string;
  /** Position in cm relative to panel top-left origin */
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  shape?: 'rect' | 'ellipse';
}

export interface UsableSubregion {
  id: string;
  label: string;
  polygon: Point2D[];
  bounds: {
    xCm: number;
    yCm: number;
    widthCm: number;
    heightCm: number;
  };
  areaCm2: number;
  maxInscribedRect: {
    xCm: number;
    yCm: number;
    widthCm: number;
    heightCm: number;
  };
  eligibleForFullPattern: boolean;
}

export interface PanelGeometry {
  outerContour: Point2D[];
  usableContour: Point2D[];
  damageExclusions: DamageRegion[];
  usableSubregions: UsableSubregion[];
  geometryProvenance: 'estimated_template' | 'user_marked' | 'physically_measured_contour';
  isDisconnected: boolean;
  outerContourAreaCm2: number;
  netContourAreaCm2: number;
  usableSubregionTotalAreaCm2: number;
  excludedDamageAreaCm2: number;
  dismantlingLossAreaCm2: number;
}

export interface GarmentRecoverySummary {
  /** Estimated gross area of original garment components */
  originalAreaCm2: number;
  /** Area lost when removing seams, overlock, hems, closures, labels */
  dismantlingLossAreaCm2: number;
  /** Remaining component area after dismantling before damage/cutting exclusion */
  remainingAfterDismantlingAreaCm2: number;
  /** Area explicitly excluded due to localized holes, stains, tears, or wear */
  excludedDamageAreaCm2: number;
  /** Area belonging to components classified as completely unusable */
  unusableComponentAreaCm2: number;
  /** Conservative cutting/shaping allowance lost on usable panels */
  cuttingLossAreaCm2: number;
  /** Usable fabric eligible for full/structural garment pattern pieces (full_panel + valid partial_use) */
  fullPanelUsableAreaCm2: number;
  /** Usable fabric restricted strictly to small details, trims, pockets, bindings (details_only) */
  detailsOnlyUsableAreaCm2: number;
  /** Total estimated recoverable cloth across eligible non-unusable components (full + details) */
  estimatedRecoverableAreaCm2: number;
  /** Confirmed recovered cloth ONLY from individually physically measured non-unusable panels */
  confirmedRecoveredAreaCm2: number;
  /** Structural cutting area available for main pattern pieces (equals fullPanelUsableAreaCm2) */
  usableCuttingAreaCm2: number;
  /** Component counts by usability tier */
  componentCounts: {
    fullPanel: number;
    partialUse: number;
    detailsOnly: number;
    unusable: number;
  };
}

/** 2. Recovered Fabric Panel Measurements (individually evaluated cloth components from disassembly) */
export interface RecoveredPanel {
  id: string;
  garmentId: string;
  garmentName: string;
  name: string;
  sectionType: string;
  /** Semantic component location on the original garment */
  location?: PanelComponentLocation;
  shape: 'rectangle' | 'trapezoid' | 'curved' | 'irregular';
  lengthCm: number;
  widthCm: number;
  grossAreaCm2: number;
  /** Remaining area after component-specific dismantling seam/hem removal */
  remainingAfterDismantlingCm2?: number;
  /** Material lost specifically during dismantling (seams, overlock, hems, closures) */
  dismantlingLossCm2?: number;
  /** Material excluded due to localized damage regions or localized wear on this panel */
  excludedDamageAreaCm2?: number;
  /** Conservative cutting margin loss on valid remaining subregions */
  cuttingLossCm2?: number;
  /** Final usable cutting area of this panel (0 if unusable) */
  usableAreaCm2: number;
  material: FabricType;
  color: string;
  colorHex: string;
  patternOrPrint?: string;
  grainDirection: 'vertical' | 'horizontal' | 'bias' | 'knit_course';
  stretch: StretchLevel;
  stretchDirection?: 'crosswise' | 'lengthwise' | 'four_way' | 'none';
  rotationRestricted?: boolean;
  damagePercent: number;
  visibleDamage?: string;
  stains?: string;
  holes?: string;
  wornAreas?: string;
  existingSeams?: string[];
  hemmedEdges?: string[];
  damageRegions?: DamageRegion[];
  unusableRegions?: string[];
  /** Polygon contour, excluded damage zones, and connected usable subregions */
  geometry?: PanelGeometry;
  /** Legacy compatibility tier synchronized with usabilityClassification */
  usability: 'high' | 'medium' | 'trim_only' | 'unusable';
  /** Mandatory 4-tier individual usability classification */
  usabilityClassification?: PanelUsabilityClassification;
  usabilityReasonPt?: string;
  usabilityReasonEn?: string;
  /** True when user explicitly overrode the panel's classification */
  userOverriddenUsability?: boolean;
  confidence?: 'low' | 'medium' | 'higher';
  physicallyMeasured?: boolean;
  provenance: DataProvenance;
  confirmedDisassembled: boolean;
}

/** 3. Body Measurements (session-only unless user explicitly saves to profile or accepts project) */
export interface BodyMeasurements {
  bustCm?: number;
  waistCm?: number;
  hipsCm?: number;
  shoulderWidthCm?: number;
  heightCm?: number;
  armLengthCm?: number;
  inseamCm?: number;
  easePreference: 'close' | 'standard' | 'relaxed';
  provenance?: DataProvenance;
}

/** 4. Final Target Garment Measurements (desired finished dimensions) */
export interface FinalGarmentMeasurements {
  targetLengthCm?: number;
  targetWaistCm?: number;
  targetBustOrChestCm?: number;
  targetHipCm?: number;
  targetSleeveLengthCm?: number;
  targetInseamCm?: number;
  targetHemWidthCm?: number;
  fitNotes?: string;
}

export interface RecoveryRangeSummary {
  grossAreaCm2: number;
  expectedUsableCm2: number;
  usableMinCm2: number;
  usableMaxCm2: number;
  damagedAreaCm2: number;
  seamAndCuttingLossCm2: number;
  confidence: 'low' | 'medium' | 'higher';
  confidenceReasonPt: string;
  confidenceReasonEn: string;
  profileId: SizingProfile;
  profileVersion: string;
  euNumericRef: string;
  summaryPt?: string;
  summaryEn?: string;
}

/**
 * TEMPORARY SOURCE GARMENT inside an active CreationSession.
 * Original photos remain strictly in React memory and are stripped prior to saving any project.
 */
export interface SessionSourceGarment {
  id: string;
  name: string;
  category: GarmentCategory;
  brand?: string;
  commercialSize: CommercialSize;
  sizingProfile?: SizingProfile;
  mainColor: string;
  mainColorHex: string;
  secondaryColors: string[];
  condition: GarmentCondition;
  visibleDamage: string;
  stains: string;
  existingModifications: string;
  comments: string;
  fabricType: FabricType;
  composition: string; // Explicitly 'Desconhecida' / 'Unknown' if not known from label
  compositionConfirmed: boolean;
  thickness: FabricThickness;
  weightGsm?: number;
  texture: string;
  stretch: StretchLevel;
  /** Strictly temporary in-memory photos (NEVER persisted) */
  tempPhotos: TempSourcePhoto[];
  measurements: SourceGarmentMeasurements;
  aiAnalysis?: {
    silhouette: string;
    fabricAppearance?: string;
    patternsAndPrints?: string;
    drapeClues?: string;
    visibleConstruction: string[];
    detectedFastenings: string[];
    reusableSections: string[];
    detailsWorthPreserving?: string[];
    componentFindings?: Array<{
      sectionType: string;
      conditionNote: string;
      suggestedUsability?: PanelUsabilityClassification;
      damageLocation?: string;
    }>;
    missingMeasurements: string[];
    confidenceNote: string;
    analyzedAt: string;
  };
  recoveredPanels: RecoveredPanel[];
  recoveryRange?: RecoveryRangeSummary;
  originalAreaCm2: number;
  dismantlingLossAreaCm2?: number;
  remainingAfterDismantlingAreaCm2?: number;
  excludedDamageAreaCm2?: number;
  unusableComponentAreaCm2?: number;
  cuttingLossAreaCm2?: number;
  fullPanelUsableAreaCm2?: number;
  detailsOnlyUsableAreaCm2?: number;
  estimatedRecoverableAreaCm2: number;
  confirmedRecoveredAreaCm2: number;
  usableCuttingAreaCm2: number;
  disassemblyConfirmed: boolean;
  provenance: DataProvenance;
  isDemoSample?: boolean;
}

/**
 * SANITIZED SOURCE MATERIAL SUMMARY stored inside an accepted DesignProject.
 * Guaranteed to contain ZERO original source garment photographs or base64 image data.
 */
export interface SourceMaterialSummary {
  id: string;
  name: string;
  category: GarmentCategory;
  commercialSize: CommercialSize;
  sizingProfile?: SizingProfile;
  mainColor: string;
  mainColorHex: string;
  fabricType: FabricType;
  composition: string;
  compositionConfirmed: boolean;
  thickness: FabricThickness;
  weightGsm?: number;
  stretch: StretchLevel;
  condition: GarmentCondition;
  visibleDamage: string;
  measurements: SourceGarmentMeasurements;
  recoveredPanels: RecoveredPanel[];
  recoveryRange?: RecoveryRangeSummary;
  originalAreaCm2: number;
  dismantlingLossAreaCm2?: number;
  remainingAfterDismantlingAreaCm2?: number;
  excludedDamageAreaCm2?: number;
  unusableComponentAreaCm2?: number;
  cuttingLossAreaCm2?: number;
  fullPanelUsableAreaCm2?: number;
  detailsOnlyUsableAreaCm2?: number;
  estimatedRecoverableAreaCm2: number;
  confirmedRecoveredAreaCm2: number;
  usableCuttingAreaCm2: number;
  disassemblyConfirmed: boolean;
  provenance: DataProvenance;
}

export interface TargetCutOption {
  id: string;
  category: TargetGarmentCategory;
  labelPt: string;
  labelEn: string;
  descriptionPt: string;
  descriptionEn: string;
  recommendedEase: 'close' | 'standard' | 'relaxed';
}

export interface DesignBrief {
  selectedGarmentIds: string[];
  targetCategory: TargetGarmentCategory;
  /** Independent commercial size for the NEW target garment (not coupled to source garment sizes) */
  targetSize: CommercialSize;
  targetSizingProfile: SizingProfile;
  targetFit: TargetFit;
  /** Dynamic category-specific cut ID or 'ai_recommend' */
  targetCutId: string;
  targetCutLabel: string;
  styles: FashionStyle[];
  preferredColors: string;
  silhouette: string;
  length: 'mini' | 'midi' | 'maxi' | 'cropped' | 'standard';
  neckline: string;
  collar: string;
  sleeveType: string;
  waistline: string;
  fit: 'fitted' | 'tailored' | 'relaxed' | 'structured' | 'asymmetrical';
  decorativeDetails: string;
  textureCombinations: string;
  complexity: 'simple' | 'intermediate' | 'couture';
  dreamDescription: string;
  additionalInstructions: string;
}

/**
 * Honest technical maturity / feasibility statuses.
 * Never overclaims production readiness from commercial sizes or rectangular approximations alone.
 */
export type ValidationStage =
  | 'creative_concept'
  | 'standard_size_estimate'
  | 'preliminary_technical'
  | 'measurements_required'
  | 'technically_evaluated'
  | 'feasible_with_additional_materials'
  | 'not_feasible'
  | 'requires_atelier_validation'
  | 'production_ready';

export type FeasibilityStatus =
  | 'FEASIBLE'
  | 'FEASIBLE_WITH_ADDITIONAL_MATERIALS'
  | 'MEASUREMENTS_REQUIRED'
  | 'REQUIRES_ATELIER_VALIDATION'
  | 'NOT_FEASIBLE';

export interface PatternPiece {
  id: string;
  name: string;
  quantity: number;
  /** Null when AI or specification omits a concrete dimension — never replaced with a fabricated number */
  widthCm: number | null;
  heightCm: number | null;
  seamAllowanceCm: number | null;
  requiredMaterial: FabricType;
  sourceGarmentId: string;
  sourceGarmentName: string;
  grainLocked: boolean;
  stretchRequired: StretchLevel;
  /** Distinguishes full structural garment pieces from small details (pockets, trims, bindings, collars, cuffs) */
  componentRole?: 'structural_panel' | 'small_detail';
  notes?: string;
}

export interface FabricAllocation {
  garmentId: string;
  garmentName: string;
  fabricType: FabricType;
  colorHex: string;
  sectionsUsed: string[];
  roleInDesign: string;
  /** Null when omitted by AI — never fabricated */
  estimatedAreaCm2: number | null;
}

/**
 * Auditable professional atelier approval record.
 * Customers can NEVER self-issue this record; only verified partners or admins via server endpoint.
 */
export interface AtelierApprovalRecord {
  id: string;
  projectId: string;
  approvedByUid: string;
  approvedByEmail: string;
  approvedByRole: 'partner' | 'admin';
  approvedAt: string;
  projectVersion: number;
  checksCompleted: string[];
  conditions: string;
}

export interface CuttingPlacement {
  pieceId: string;
  pieceName: string;
  instanceIndex: number;
  panelId: string;
  panelName: string;
  garmentName: string;
  subregionId?: string;
  componentRole?: 'structural_panel' | 'small_detail';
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
  usabilityClassification?: PanelUsabilityClassification;
  panelWidthCm: number;
  panelHeightCm: number;
  effectiveWidthCm: number;
  effectiveHeightCm: number;
  grainDirection: string;
  panelShape?: RecoveredPanel['shape'];
  curvedBoundaryAllowanceCm?: number;
  rotationRestricted?: boolean;
  damagedZoneExcluded?: boolean;
  outerContour?: Point2D[];
  usableContour?: Point2D[];
  damageExclusions?: DamageRegion[];
  usableSubregionsCount?: number;
  geometryProvenance?: 'estimated_template' | 'user_marked' | 'physically_measured_contour';
  geometryEngineNote?: string;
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
  componentRole?: 'structural_panel' | 'small_detail';
  reason: string;
}

export interface FeasibilityReport {
  status: FeasibilityStatus;
  validationStage: ValidationStage;
  geometryApproximation: 'rectangular_preliminary';
  geometryMode?: 'polygon_subregions_preliminary' | 'polygon_subregions_measured';
  allPanelsPhysicallyMeasured: boolean;
  geometryChecksPassed: boolean;
  atelierValidated: boolean;
  summary: string;
  missingMeasurements: string[];
  totalRequiredAreaCm2: number;
  totalAvailableAreaCm2: number;
  /** Separated material pool: full/partial structural panels only */
  fullPanelAvailableAreaCm2?: number;
  /** Separated material pool: details-only components (trims, narrow sleeves, collars, cuffs) */
  detailsOnlyAvailableAreaCm2?: number;
  /** Excluded damage area across source panels */
  excludedDamageAreaCm2?: number;
  /** Dismantling loss across source panels */
  dismantlingLossAreaCm2?: number;
  totalAllocatedAreaCm2: number;
  allocatedFullPanelAreaCm2?: number;
  allocatedDetailsAreaCm2?: number;
  remainingUsableAreaCm2: number;
  unallocatedFullPanelAreaCm2?: number;
  unallocatedDetailsAreaCm2?: number;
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

export type ProposalVisualKind =
  | 'ai_generated'
  | 'demo_example'
  | 'schematic_flat'
  | 'local_realistic';

export type VisualViewAngle = 'front' | 'back' | 'side' | 'detail';

export type VisualEngineKind =
  | 'atelier_generative_model'
  | 'atelier_procedural_compositor'
  | 'atelier_technical_flat';

export type MaterialFeasibilityTier =
  | 'feasible_from_supplied'
  | 'pending_physical_verification'
  | 'feasible_with_additional_materials'
  | 'not_feasible_as_requested';

export type FirestoreConnectionStatus =
  | 'connected'
  | 'missing_test_doc'
  | 'permission_denied'
  | 'auth_failure'
  | 'invalid_config'
  | 'network_failure'
  | 'unavailable';

export interface FirestoreConnectionReport {
  status: FirestoreConnectionStatus;
  reachable: boolean;
  databaseId: string;
  projectId: string;
  code?: string;
  message: string;
  checkedAt: string;
}

export interface MaterialCompatibilityIssue {
  severity: 'info' | 'warning' | 'critical';
  code: string;
  messagePt: string;
  messageEn: string;
  mitigationPt: string;
  mitigationEn: string;
}

export interface MaterialCompatibilityReport {
  overallScore: number;
  grade: 'excellent' | 'good' | 'caution' | 'challenging';
  summaryPt: string;
  summaryEn: string;
  roleAssignments: Array<{
    slot: 'primary' | 'secondary' | 'accent' | 'trim';
    garmentId: string;
    garmentName: string;
    fabricType: FabricType;
    rationalePt: string;
    rationaleEn: string;
  }>;
  issues: MaterialCompatibilityIssue[];
  preservedSourceDetails: string[];
}

export type VisualRepresentationHonesty =
  | 'conceptual_infeasible'
  | 'source_material_preview'
  | 'geometry_backed_preliminary'
  | 'physically_verified_layout';

export interface ManifestComponentBinding {
  pieceId: string;
  pieceName: string;
  instanceIndex: number;
  componentRole: 'structural_panel' | 'small_detail';
  allocationStatus: 'placed_from_source' | 'complementary_required' | 'missing_unplaced';
  requiredWidthCm: number;
  requiredHeightCm: number;
  sourceGarmentId?: string;
  sourceGarmentName?: string;
  sourcePanelId?: string;
  sourcePanelName?: string;
  subregionId?: string;
  cutPositionCm?: { xCm: number; yCm: number; widthCm: number; heightCm: number; rotated: boolean };
  fabricType: FabricType;
  colorHex: string;
  /** Transient in-memory photo URL belonging strictly to the assigned source garment (stripped before persistence) */
  sourcePhotoUrl?: string;
  sourcePhotoAngle?: PhotoAngle;
  allocatedAreaCm2: number;
}

export interface ProposalVisualManifest {
  manifestVersion: '1.0';
  proposalId: string;
  targetCategory: TargetGarmentCategory;
  cutId: string;
  cutLabel: string;
  feasibilityTier: MaterialFeasibilityTier;
  representationMode: VisualRepresentationHonesty;
  assignedGarmentIds: string[];
  assignedPanelIds: string[];
  hasComplementaryFabricZones: boolean;
  complementaryFabricM2: number;
  missingStructuralPieces: string[];
  components: ManifestComponentBinding[];
  honestyLabelPt: string;
  honestyLabelEn: string;
}

/**
 * Proprietary Atelier Reverie Intelligence & Creative Engine metadata attached to each proposal.
 * Operates with ZERO external AI dependencies (no Gemini, no third-party generative APIs).
 * Explicitly distinguishes operational procedural/technical previews from generative neural weights.
 */
export interface CreativeEngineMetadata {
  engineVersion: string;
  blueprintId: string;
  constructionTemplateId: string;
  constructionTemplateName: string;
  seamArchitecture: string;
  closureSpec: string;
  preservedSourceDetails: string[];
  compatibilityScore: number;
  compatibilityGrade: 'excellent' | 'good' | 'caution' | 'challenging';
  compatibilitySummary: string;
  compatibilityMitigations: string[];
  differentiationScore?: number;
  differentiationSummary?: string;
  reasoningBackend: 'atelier_proprietary_engine';
  underlyingReasoningModel?: string;
  visualEngineKind: VisualEngineKind;
  underlyingVisualModel?: string;
  /** Always false unless trained proprietary generative neural weights actually produced the visual */
  isGenerativeAiVisual: boolean;
  usedSourceReferencePhotos: number;
  visualDisclosure: string;
  feasibilityTier?: MaterialFeasibilityTier;
  /** Per-proposal honest explanation in user language (missing pieces, complementary m², or measurement warning) */
  feasibilityExplanation?: string;
  /** Exact structural pieces missing or unplaced for THIS specific proposal */
  missingStructuralPieces?: string[];
  /** Exact complementary fabric area (m²) needed for THIS specific proposal (0 when supplied cloth suffices) */
  complementaryFabricM2?: number;
  /** Purely optional advisory alternative category — NEVER applied automatically without explicit user action */
  optionalAlternativeCategory?: TargetGarmentCategory;
  adaptedFromCategory?: TargetGarmentCategory;
  adaptationNotice?: string;
  /** Structured construction-to-visual manifest linking every piece to exact source panel/garment or complementary fabric */
  visualManifest?: ProposalVisualManifest;
  /** Strictly in-memory multi-view cache (stripped of data:/blob: URLs before Firestore persistence) */
  generatedViews?: Partial<Record<VisualViewAngle, string>>;
}

export interface FashionConcept {
  id: string;
  name: string;
  description: string;
  targetCategory: TargetGarmentCategory;
  cutId: string;
  cutLabel: string;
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
  /** Null when omitted by AI; cost estimator derives dynamic labor hours transparently */
  estimatedLaborHours: number | null;
  complexity: 'simple' | 'intermediate' | 'couture';
  technicalLimitations?: string[];
  missingInformation?: string[];
  /** Transient generated visual or demo visual; only saved if user explicitly consents upon acceptance */
  previewImageUrl?: string;
  visualKind: ProposalVisualKind;
  visualSourceNote?: string;
  paletteHexes: string[];
  refinementHistory: string[];
  feasibilityReport?: FeasibilityReport;
  creativeEngine?: CreativeEngineMetadata;
  isDemoConcept?: boolean;
}

export type CreationStep = 'sources' | 'design_brief' | 'proposals';

/**
 * TEMPORARY IN-MEMORY CREATION SESSION.
 * Holds source garments, temporary photos, measurements, brief, and 3 proposals
 * ONLY until the user explicitly accepts and saves a DesignProject or discards the session.
 */
export interface CreationSession {
  sessionId: string;
  step: CreationStep;
  sourceGarments: SessionSourceGarment[];
  bodyMeasurements: BodyMeasurements;
  saveBodyToProfile: boolean;
  finalGarmentMeasurements: FinalGarmentMeasurements;
  brief: DesignBrief;
  proposals: FashionConcept[];
  selectedProposalId: string | null;
  generationMode: 'proprietary_engine' | 'demo_example' | null;
  hasUnsavedChanges: boolean;
  startedAt: string;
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
  dismantlingPrepHours?: number;
  dismantlingPrepEur?: number;
  productionServiceEur: number;
  deliveryEur: number;
  platformFeeEur: number;
  subtotalEur: number;
  taxesEur: number;
  finalPriceEur: number;
  estimatedMinEur?: number;
  estimatedMaxEur?: number;
  isEstimatedRange?: boolean;
  currency: 'EUR';
  notes: string;
}

export interface SustainabilityMetrics {
  garmentsReusedCount: number;
  recoveredFabricM2: number;
  fabricUsedM2: number;
  remainingUsableM2: number;
  estimatedCuttingWasteM2?: number;
  estimatedTextileWasteAvoidedKg: number;
  additionalMaterialsCount: number;
  isConfirmedMeasurement: boolean;
  methodologyNote?: string;
}

/**
 * PERSISTENT ACCEPTED DESIGN PROJECT.
 * Saved ONLY when the user explicitly accepts a generated design.
 * Never contains original source garment photographs.
 */
export interface DesignProject {
  id: string;
  ownerId: string;
  title: string;
  brief: DesignBrief;
  /** Sanitized metadata summaries of source garments (zero source photos) */
  sourceMaterials: SourceMaterialSummary[];
  /** Accepted concept + optional alternatives from the session (stripped of unapproved data URLs) */
  concepts: FashionConcept[];
  selectedConceptId: string;
  /** Optional generated visual URL saved to Firebase Storage ONLY with explicit customer consent */
  acceptedVisualUrl?: string;
  acceptedVisualSavedWithConsent: boolean;
  validationStage: ValidationStage;
  feasibilityReport?: FeasibilityReport;
  costEstimateDiy?: CostBreakdown;
  costEstimateAtelier?: CostBreakdown;
  costAssumptions: CostAssumptions;
  sustainability: SustainabilityMetrics;
  bodyMeasurements?: BodyMeasurements;
  finalGarmentMeasurements?: FinalGarmentMeasurements;
  atelierValidated: boolean;
  atelierApproval?: AtelierApprovalRecord;
  projectVersion?: number;
  isFavorite: boolean;
  isDemoProject?: boolean;
  status: 'accepted' | 'evaluated' | 'quotation_requested' | 'in_production' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAtelier {
  id: string;
  ownerUid?: string;
  email?: string;
  name: string;
  city: string;
  specialties: string[];
  supportedCategories?: TargetGarmentCategory[];
  services?: string[];
  hourlyRateEur: number;
  leadTimeDays: number;
  bioPt: string;
  bioEn: string;
  /** Explicitly separates demonstration placeholder entries from real onboarded partners */
  isDemoExample: boolean;
  verified: boolean;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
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
  quotedTotalEur: number | null;
  leadTimeDays: number;
  status: 'requested' | 'awaiting_atelier_response' | 'quoted' | 'approved' | 'declined';
  isDemoSimulation?: boolean;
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
  isDemoSimulation?: boolean;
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
  monthlyPriceEur: number | null;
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
  partnerNetworkConfigured: boolean;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  preferredLanguage: Language;
  role: 'customer' | 'partner' | 'admin';
  partnerAtelierId?: string;
  aiCredits: number;
  planId: string;
  gdprConsent: boolean;
  gdprConsentAt?: string;
  /** Explicit consent for internal Atelier Reverie in-memory visual analysis of uploaded temporary photos */
  aiProcessingConsent: boolean;
  aiProcessingConsentAt?: string;
  bodyMeasurements?: BodyMeasurements;
  createdAt: string;
  updatedAt: string;
}

/**
 * Simplified 3-destination primary customer navigation (O Meu Atelier, Criar peça, Os meus projetos)
 * + discreet Account control + restricted partner & admin portals.
 * Patterns, materials, costs, and quotations live contextually inside the Unified Project Workspace.
 */
export type StudioSection =
  | 'dashboard'
  | 'create'
  | 'creations'
  | 'account'
  | 'partner'
  | 'admin';

export type ProjectWorkspaceTab =
  | 'design'
  | 'patterns'
  | 'materials'
  | 'cost'
  | 'quotations';
