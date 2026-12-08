import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Calculator,
  CheckCircle2,
  CreditCard,
  Download,
  Heart,
  Layers,
  Lock,
  MapPin,
  Package,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type {
  AtelierApprovalRecord,
  DesignProject,
  Order,
  PartnerAtelier,
  ProjectWorkspaceTab,
} from '../../types/studio';
import { cm2ToM2 } from '../../engine/textileRecovery';
import { createStripeCheckoutSession, requestAtelierProjectApproval } from '../../lib/aiClient';
import { StudioImage, TechnicalFlatIllustration } from '../GarmentIllustration';
import { PatternsView } from './PatternsView';
import { CostEstimatorView } from './CostEstimatorView';

function downloadProjectPackage(project: DesignProject) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atelier-reverie-dossier-${project.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const ORDER_STEPS: Order['productionStatus'][] = [
  'confirmed',
  'awaiting_garments',
  'disassembly',
  'cutting',
  'sewing',
  'quality_check',
  'shipped',
  'delivered',
];

const ORDER_STEP_LABELS: Record<Order['productionStatus'], { pt: string; en: string }> = {
  confirmed: { pt: 'Confirmada', en: 'Confirmed' },
  awaiting_garments: { pt: 'Envio Peças', en: 'Awaiting Garments' },
  disassembly: { pt: 'Desmontagem', en: 'Disassembly' },
  cutting: { pt: 'Corte', en: 'Cutting' },
  sewing: { pt: 'Costura', en: 'Sewing' },
  quality_check: { pt: 'Controlo', en: 'Quality Check' },
  shipped: { pt: 'Expedida', en: 'Shipped' },
  delivered: { pt: 'Entregue', en: 'Delivered' },
};

const PAYMENT_STATUS_LABELS: Record<Order['paymentStatus'], { pt: string; en: string }> = {
  pending_gateway_config: {
    pt: 'Gateway de pagamento por configurar (sem cobrança online)',
    en: 'Payment gateway not configured (no online charge)',
  },
  awaiting_payment: { pt: 'A aguardar pagamento', en: 'Awaiting payment' },
  paid: { pt: 'Pago', en: 'Paid' },
};

// ==================== UNIFIED PROJECT WORKSPACE (MY PROJECTS) ====================
export const CreationsView: React.FC = () => {
  const {
    t,
    language,
    firebaseUser,
    projects,
    activeProject,
    setActiveProjectId,
    activeProjectTab,
    setActiveProjectTab,
    partnerAteliers,
    realPartners,
    platformConfig,
    quotations,
    orders,
    requestQuotation,
    approveQuotation,
    startNewCreationSession,
    toggleFavoriteProject,
    removeProject,
  } = useStudio();

  const isEn = language === 'en';
  const [quoteNotes, setQuoteNotes] = useState('');
  const [submittingAtelierId, setSubmittingAtelierId] = useState<string | null>(null);
  const [checkoutBusyId, setCheckoutBusyId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const selectedConcept = useMemo(() => {
    if (!activeProject) return null;
    return (
      activeProject.concepts.find((c) => c.id === activeProject.selectedConceptId) ??
      activeProject.concepts[0] ??
      null
    );
  }, [activeProject]);

  const projectQuotations = useMemo(
    () => (activeProject ? quotations.filter((q) => q.projectId === activeProject.id) : []),
    [activeProject, quotations],
  );

  const projectOrders = useMemo(
    () => (activeProject ? orders.filter((o) => o.projectId === activeProject.id) : []),
    [activeProject, orders],
  );

  const workspaceTabs: Array<{
    id: ProjectWorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'design', label: isEn ? 'Design' : 'Design', icon: Sparkles },
    { id: 'patterns', label: isEn ? 'Patterns & Cut' : 'Moldes e Corte', icon: Ruler },
    { id: 'materials', label: isEn ? 'Materials' : 'Materiais', icon: Layers },
    { id: 'cost', label: isEn ? 'Costs & DIY' : 'Custos e DIY', icon: Calculator },
    { id: 'quotations', label: isEn ? 'Atelier & Orders' : 'Ateliê e Encomendas', icon: Package },
  ];

  const handleRequestQuote = async (atelierId: string) => {
    if (!activeProject) return;
    const atelier = partnerAteliers.find((a) => a.id === atelierId);
    if (!atelier) return;
    setSubmittingAtelierId(atelierId);
    try {
      await requestQuotation({
        project: activeProject,
        atelier,
        estimatedTotalEur: activeProject.costEstimateAtelier?.finalPriceEur ?? 140,
        notes: quoteNotes.trim(),
      });
      setQuoteNotes('');
    } finally {
      setSubmittingAtelierId(null);
    }
  };

  const handleStartOrderCheckout = async (order: Order) => {
    setCheckoutNotice(null);
    if (!firebaseUser) {
      setCheckoutNotice(
        isEn
          ? 'Sign in with Google to initiate Stripe Checkout.'
          : 'Inicie sessão com Google para iniciar o pagamento Stripe.',
      );
      return;
    }
    setCheckoutBusyId(order.id);
    try {
      const res = await createStripeCheckoutSession({
        mode: 'atelier_order',
        itemId: order.id,
        orderId: order.id,
        projectId: order.projectId,
        title: `${order.projectTitle} — ${order.atelierName}`,
        amountEur: order.totalPriceEur,
        language,
      });
      if (res.available && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        setCheckoutNotice(
          res.reason ||
            (isEn
              ? 'Stripe Checkout is not configured on this server (missing STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).'
              : 'O Stripe Checkout não está configurado neste servidor (em falta STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).'),
        );
      }
    } finally {
      setCheckoutBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.creations.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.creations.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={startNewCreationSession}
          className="px-4 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.dashboard.startCreationCta}
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.creations.emptyTitle}</h2>
          <p className="text-sm text-[#5C564F] max-w-xl mx-auto">{t.creations.emptyDesc}</p>
          <button
            type="button"
            onClick={startNewCreationSession}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.dashboard.startCreationCta}
          </button>
        </div>
      ) : (
        <>
          {/* Compact Saved Projects Selector Strip */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#5C564F]">
                {isEn ? 'Select a saved project' : 'Selecionar projeto guardado'} ({projects.length})
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((proj) => {
                const isSelected = activeProject?.id === proj.id;
                return (
                  <article
                    key={proj.id}
                    className={`min-w-0 overflow-hidden bg-white border p-4 space-y-3 transition-colors ${
                      isSelected ? 'border-[#141413] ring-1 ring-[#141413]' : 'border-[#E5DFD5] hover:border-[#8C7355]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveProjectId(proj.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-[11px] text-[#8C7355] truncate">
                          {t.targetCategories[proj.brief.targetCategory]} ({proj.brief.targetSize ?? 'M'}) ·{' '}
                          {t.validationStages[proj.validationStage]}
                        </p>
                        <h2 className="font-editorial text-xl text-[#141413] truncate mt-0.5">
                          {proj.title}
                        </h2>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleFavoriteProject(proj.id)}
                          aria-label={isEn ? 'Toggle favorite' : 'Marcar favorito'}
                          className="p-1.5 border border-[#E5DFD5] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              proj.isFavorite ? 'fill-[#8E1F2A] text-[#8E1F2A]' : 'text-[#5C564F]'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeProject(proj.id)}
                          aria-label={`${t.common.delete} ${proj.title}`}
                          className="p-1.5 border border-[#E5DFD5] text-[#5C564F] hover:text-[#A82424] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#5C564F] pt-2 border-t border-[#F2EDE6]">
                      <span className="inline-flex items-center gap-1 text-[#1B6B4A]">
                        <Lock className="w-3 h-3" />
                        {proj.sourceMaterials.length} {isEn ? 'materials · 0 photos' : 'materiais · 0 fotos'}
                      </span>
                      <span className="font-mono text-[#141413]">
                        €{(proj.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(0)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* UNIFIED PROJECT WORKSPACE (5 Contextual Tabs) */}
          {activeProject && selectedConcept && (
            <section className="space-y-6 pt-2">
              <div className="bg-white border border-[#141413] p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-[#8C7355]">
                      {t.targetCategories[activeProject.brief.targetCategory]} ·{' '}
                      {isEn ? 'Target Size' : 'Tamanho Alvo'} {activeProject.brief.targetSize ?? 'M'} ·{' '}
                      {t.validationStages[activeProject.validationStage]}
                    </p>
                    <h2 className="font-editorial text-2xl sm:text-3xl text-[#141413] mt-0.5 font-normal">
                      {activeProject.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadProjectPackage(activeProject)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.atelier.exportPackageBtn}</span>
                    </button>
                  </div>
                </div>

                {/* 5 Contextual Tabs */}
                <div
                  role="tablist"
                  aria-label="Project workspace sections"
                  className="flex flex-wrap gap-2 border-t border-[#E5DFD5] pt-4"
                >
                  {workspaceTabs.map(({ id, label, icon: Icon }) => {
                    const active = activeProjectTab === id;
                    return (
                      <button
                        key={id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setActiveProjectTab(id)}
                        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                            : 'bg-[#FAF8F5] text-[#5C564F] border-[#E5DFD5] hover:text-[#141413] hover:border-[#8C7355]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TAB 1: DESIGN OVERVIEW */}
              {activeProjectTab === 'design' && (
                <div className="grid lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 min-w-0 bg-white border border-[#E5DFD5] p-5 space-y-4">
                    <div className="border border-[#E5DFD5] bg-[#FAF8F5] min-h-[320px] flex items-center justify-center overflow-hidden">
                      {activeProject.acceptedVisualUrl ? (
                        <StudioImage
                          src={activeProject.acceptedVisualUrl}
                          alt={activeProject.title}
                          className="w-full max-h-[420px] object-contain"
                        />
                      ) : (
                        <div className="p-4 w-full">
                          <TechnicalFlatIllustration
                            concept={selectedConcept}
                            view="front"
                            targetCategory={activeProject.brief.targetCategory}
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedConcept.paletteHexes.map((hex, idx) => (
                        <span
                          key={idx}
                          className="w-6 h-6 border border-[#E5DFD5]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <span className="text-xs text-[#5C564F] ml-1">
                        {selectedConcept.cutLabel}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-7 min-w-0 bg-white border border-[#E5DFD5] p-6 space-y-5">
                    <div>
                      <p className="text-xs text-[#8C7355]">
                        {t.styles[selectedConcept.style]} · {selectedConcept.silhouette}
                      </p>
                      <h3 className="font-editorial text-2xl text-[#141413] mt-1">
                        {selectedConcept.name}
                      </h3>
                      <p className="text-sm text-[#5C564F] mt-2 leading-relaxed">
                        {selectedConcept.description}
                      </p>
                    </div>

                    {selectedConcept.creativeEngine && (
                      <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-[#141413]">
                            {selectedConcept.creativeEngine.constructionTemplateName}
                          </p>
                          <span className="font-mono text-[#1B6B4A]">
                            {isEn ? 'Compatibility' : 'Compatibilidade'}:{' '}
                            {selectedConcept.creativeEngine.compatibilityScore}/100
                          </span>
                        </div>
                        <p className="text-[#5C564F]">
                          {selectedConcept.creativeEngine.seamArchitecture} ·{' '}
                          {selectedConcept.creativeEngine.closureSpec}
                        </p>
                        {selectedConcept.creativeEngine.preservedSourceDetails.length > 0 && (
                          <p className="text-[#5C564F]">
                            <span className="text-[#141413] font-medium">
                              {isEn ? 'Preserved details:' : 'Detalhes preservados:'}
                            </span>{' '}
                            {selectedConcept.creativeEngine.preservedSourceDetails.join(' · ')}
                          </p>
                        )}
                        <p className="text-[11px] text-[#8C7355]">
                          {selectedConcept.creativeEngine.visualDisclosure}
                        </p>
                      </div>
                    )}

                    {selectedConcept.refinementHistory.length > 0 && (
                      <div className="border border-[#E5DFD5] bg-white p-3.5 text-xs space-y-1">
                        <p className="font-medium text-[#141413]">
                          {isEn ? 'Design Refinement History' : 'Histórico de Refinamentos do Design'}
                        </p>
                        {selectedConcept.refinementHistory.map((step, i) => (
                          <p key={i} className="text-[#5C564F]">
                            {i + 1}. {step}
                          </p>
                        ))}
                      </div>
                    )}

                    {activeProject.atelierApproval && (
                      <div className="border border-[#1B6B4A]/35 bg-[#1B6B4A]/5 p-4 text-xs space-y-1">
                        <p className="font-medium text-[#1B6B4A] inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          <span>
                            {isEn ? 'Professional Atelier Validation Issued' : 'Validação Profissional de Ateliê Emitida'}
                          </span>
                        </p>
                        <p className="text-[#5C564F]">
                          {activeProject.atelierApproval.approvedByEmail} ({activeProject.atelierApproval.approvedByRole}) ·{' '}
                          {new Date(activeProject.atelierApproval.approvedAt).toLocaleDateString(language)}
                        </p>
                        <p className="text-[#5C564F]">{activeProject.atelierApproval.conditions}</p>
                      </div>
                    )}

                    <div className="space-y-2 border-t border-[#E5DFD5] pt-4">
                      <p className="text-xs font-medium text-[#141413]">
                        {isEn ? 'Sewing Sequence' : 'Sequência de Costura'}
                      </p>
                      <ol className="space-y-1.5 text-xs text-[#5C564F]">
                        {selectedConcept.sewingSequence.map((step, i) => (
                          <li key={i} className="flex gap-2">
                            <Scissors className="w-3.5 h-3.5 text-[#8C7355] shrink-0 mt-0.5" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PATTERNS & CUTTING PLAN */}
              {activeProjectTab === 'patterns' && <PatternsView embedded />}

              {/* TAB 3: SOURCE MATERIALS & RECOVERY SUMMARY */}
              {activeProjectTab === 'materials' && (
                <div className="space-y-5">
                  <div className="bg-[#F2EDE6] border border-[#E5DFD5] p-4 flex items-start gap-2.5 text-xs text-[#5C564F]">
                    <Lock className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
                    <span>
                      {isEn
                        ? 'Privacy guarantee: only sanitized textile summaries and dimensions are retained in this project. Zero original garment photographs are stored.'
                        : 'Garantia de privacidade: apenas os resumos têxteis e dimensões são guardados neste projeto. Zero fotografias originais da roupa ficam armazenadas.'}
                    </span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-5">
                    {activeProject.sourceMaterials.map((mat) => (
                      <article key={mat.id} className="bg-white border border-[#E5DFD5] p-5 space-y-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="w-9 h-9 border border-[#E5DFD5] shrink-0"
                            style={{ backgroundColor: mat.mainColorHex }}
                          />
                          <div>
                            <h3 className="font-editorial text-xl text-[#141413]">{mat.name}</h3>
                            <p className="text-xs text-[#5C564F]">
                              {t.categories[mat.category]} · {mat.commercialSize} · {t.fabrics[mat.fabricType]} ·{' '}
                              {t.conditions[mat.condition]}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF8F5] border border-[#E5DFD5] p-3">
                          <div>
                            <span className="text-[#5C564F] block">
                              {isEn ? 'Usable Fabric' : 'Tecido Útil'}
                            </span>
                            <span className="font-mono text-[#141413] font-medium">
                              {mat.recoveryRange
                                ? `${cm2ToM2(mat.recoveryRange.usableMinCm2).toFixed(2)}–${cm2ToM2(
                                    mat.recoveryRange.usableMaxCm2,
                                  ).toFixed(2)} m²`
                                : `${cm2ToM2(mat.usableCuttingAreaCm2).toFixed(2)} m²`}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5C564F] block">
                              {isEn ? 'Provenance' : 'Origem dos Dados'}
                            </span>
                            <span className="font-mono text-[#8C7355]">
                              {t.provenance[mat.provenance]}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs space-y-1">
                          <p className="font-medium text-[#141413]">
                            {isEn ? 'Recovered Panels' : 'Painéis Recuperados'} ({mat.recoveredPanels.length})
                          </p>
                          <ul className="divide-y divide-[#F2EDE6]">
                            {mat.recoveredPanels.map((panel) => (
                              <li key={panel.id} className="py-1.5 flex justify-between gap-2 text-[#5C564F]">
                                <span className="truncate">{panel.name}</span>
                                <span className="font-mono text-[#141413] shrink-0">
                                  {panel.lengthCm}×{panel.widthCm} cm · {t.provenance[panel.provenance]}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: COST ESTIMATOR & DIY */}
              {activeProjectTab === 'cost' && <CostEstimatorView embedded />}

              {/* TAB 5: ATELIER QUOTATIONS & ORDERS */}
              {activeProjectTab === 'quotations' && (
                <div className="space-y-6">
                  {/* Honest Partner & Payment Disclosures */}
                  <div className="grid md:grid-cols-2 gap-4 text-xs">
                    <div className="bg-[#F2EDE6] border border-[#E5DFD5] p-4 flex items-start gap-2.5 text-[#5C564F]">
                      <AlertTriangle className="w-4 h-4 text-[#8C7355] shrink-0 mt-0.5" />
                      <span>
                        {realPartners.length > 0
                          ? isEn
                            ? `${realPartners.length} verified partner atelier(s) registered in Firestore.`
                            : `${realPartners.length} ateliê(s) parceiro(s) real(is) registado(s) no Firestore.`
                          : t.atelier.unconfiguredPartnersNotice}
                      </span>
                    </div>
                    <div className="bg-white border border-[#E5DFD5] p-4 flex items-start gap-2.5 text-[#5C564F]">
                      <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
                      <span>{t.atelier.paymentNotice}</span>
                    </div>
                  </div>

                  {checkoutNotice && (
                    <div
                      role="alert"
                      className="border border-[#A15C07]/40 bg-[#FEF6EC] p-4 text-xs text-[#A15C07] flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{checkoutNotice}</span>
                    </div>
                  )}

                  {/* Tailoring Notes */}
                  <div className="bg-white border border-[#E5DFD5] p-5 space-y-3">
                    <label htmlFor="workspace-atelier-notes" className="block text-xs font-medium text-[#141413]">
                      {isEn
                        ? 'Tailoring Notes for Quotation Request (optional)'
                        : 'Notas de Confeção para o Pedido de Orçamento (opcional)'}
                    </label>
                    <input
                      id="workspace-atelier-notes"
                      type="text"
                      value={quoteNotes}
                      onChange={(e) => setQuoteNotes(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g. Desired deadline, intermediate fitting, lining preference...'
                          : 'ex.: Prazo pretendido, prova intermédia, preferência de forro...'
                      }
                      className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#141413]"
                    />
                  </div>

                  {/* Ateliers Directory */}
                  <div className="grid md:grid-cols-2 gap-5">
                    {partnerAteliers.map((atelier) => (
                      <article
                        key={atelier.id}
                        className="bg-white border border-[#E5DFD5] p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-[#5C564F]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#8C7355]" />
                              {atelier.city}
                            </span>
                            <span className="font-mono text-[10px] px-2 py-0.5 bg-[#F2EDE6] text-[#8C7355] border border-[#E5DFD5]">
                              {atelier.isDemoExample || !platformConfig.partnerNetworkConfigured
                                ? isEn
                                  ? 'DEMO EXAMPLE'
                                  : 'EXEMPLO DEMO'
                                : isEn
                                  ? 'VERIFIED PARTNER'
                                  : 'PARCEIRO VERIFICADO'}
                            </span>
                          </div>
                          <h3 className="font-editorial text-2xl text-[#141413]">{atelier.name}</h3>
                          <p className="text-xs text-[#5C564F] leading-relaxed">
                            {isEn ? atelier.bioEn : atelier.bioPt}
                          </p>
                          <p className="text-[11px] text-[#8C7355]">{atelier.specialties.join(' · ')}</p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-[#E5DFD5]">
                          <div className="flex justify-between text-xs font-mono tabular-nums">
                            <span className="text-[#5C564F]">€{atelier.hourlyRateEur.toFixed(2)}/h</span>
                            <span className="text-[#141413]">
                              ~{atelier.leadTimeDays} {isEn ? 'days' : 'dias'}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={submittingAtelierId === atelier.id}
                            onClick={() => void handleRequestQuote(atelier.id)}
                            className="w-full py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
                          >
                            {submittingAtelierId === atelier.id
                              ? t.common.loading
                              : t.atelier.requestQuoteBtn}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>

                  {/* Project Quotations */}
                  <div className="space-y-3">
                    <h3 className="font-editorial text-xl text-[#141413]">
                      {t.atelier.quotationsTitle} ({projectQuotations.length})
                    </h3>
                    {projectQuotations.length === 0 ? (
                      <p className="text-xs text-[#5C564F] bg-white border border-[#E5DFD5] p-5">
                        {isEn
                          ? 'No quotation requests for this project yet.'
                          : 'Ainda não existem pedidos de orçamento para este projeto.'}
                      </p>
                    ) : (
                      <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                              <th className="py-3 px-4 font-medium">Ateliê</th>
                              <th className="py-3 px-3 font-medium text-right">
                                {isEn ? 'Indicative / Quoted' : 'Estimado / Proposto'}
                              </th>
                              <th className="py-3 px-3 font-medium">{isEn ? 'Status' : 'Estado'}</th>
                              <th className="py-3 px-4 font-medium text-right">{isEn ? 'Action' : 'Ação'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F2EDE6]">
                            {projectQuotations.map((q) => (
                              <tr key={q.id}>
                                <td className="py-3 px-4 font-medium text-[#141413]">
                                  {q.atelierName}
                                  {q.isDemoSimulation && (
                                    <span className="ml-2 font-mono text-[10px] px-1.5 py-0.5 bg-[#F2EDE6] text-[#8C7355]">
                                      {isEn ? 'SIMULATION' : 'SIMULAÇÃO'}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono text-right text-[#141413]">
                                  {q.quotedTotalEur !== null
                                    ? `€${q.quotedTotalEur.toFixed(2)}`
                                    : `~€${q.estimatedTotalEur.toFixed(2)}`}
                                </td>
                                <td className="py-3 px-3 font-mono text-[#8C7355]">{q.status}</td>
                                <td className="py-3 px-4 text-right">
                                  {q.status === 'approved' ? (
                                    <span className="text-[#1B6B4A] inline-flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {isEn ? 'Approved' : 'Aprovado'}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void approveQuotation(q.id)}
                                      className="px-3 py-1.5 bg-[#141413] text-[#FAF8F5] text-xs hover:bg-[#2B2A27] cursor-pointer"
                                    >
                                      {t.atelier.approveQuote}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Project Orders & Stripe Payment Trigger */}
                  {projectOrders.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-editorial text-xl text-[#141413]">
                        {t.atelier.ordersTitle} ({projectOrders.length})
                      </h3>
                      {projectOrders.map((ord) => {
                        const currentIdx = ORDER_STEPS.indexOf(ord.productionStatus);
                        return (
                          <article key={ord.id} className="bg-white border border-[#E5DFD5] p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <p className="font-mono text-xs text-[#8C7355]">
                                  {ord.id} · {ord.atelierName}
                                </p>
                                <p className="text-xs text-[#5C564F] mt-0.5">
                                  {isEn
                                    ? PAYMENT_STATUS_LABELS[ord.paymentStatus].en
                                    : PAYMENT_STATUS_LABELS[ord.paymentStatus].pt}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-lg text-[#141413]">
                                  €{ord.totalPriceEur.toFixed(2)}
                                </span>
                                {ord.paymentStatus !== 'paid' && (
                                  <button
                                    type="button"
                                    disabled={checkoutBusyId === ord.id}
                                    onClick={() => void handleStartOrderCheckout(ord)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>
                                      {checkoutBusyId === ord.id
                                        ? t.common.loading
                                        : isEn
                                          ? 'Pay via Stripe'
                                          : 'Pagar via Stripe'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                              {ORDER_STEPS.map((step, idx) => (
                                <div key={step} className="space-y-1">
                                  <div
                                    className={`h-1.5 ${
                                      idx <= currentIdx ? 'bg-[#141413]' : 'bg-[#E5DFD5]'
                                    }`}
                                  />
                                  <p className="text-[10px] truncate text-[#5C564F]">
                                    {isEn ? ORDER_STEP_LABELS[step].en : ORDER_STEP_LABELS[step].pt}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

// ==================== REAL PARTNER ATELIER PORTAL ====================
export const PartnerPortalView: React.FC = () => {
  const {
    t,
    language,
    firebaseUser,
    isPartner,
    isAdmin,
    profile,
    realPartners,
    projects,
    quotations,
    orders,
    savePartnerProfile,
    submitPartnerQuote,
    applyAtelierApproval,
    advanceOrderStatus,
  } = useStudio();

  const isEn = language === 'en';

  const existingPartner = realPartners.find(
    (p) => p.ownerUid === profile.uid || p.id === profile.partnerAtelierId,
  );

  const [partnerForm, setPartnerForm] = useState<PartnerAtelier>(
    existingPartner ?? {
      id: `partner_${profile.uid.slice(0, 8)}`,
      ownerUid: profile.uid,
      email: profile.email,
      name: '',
      city: 'Lisboa',
      specialties: ['Alfaiataria', 'Reaproveitamento de Ganga'],
      hourlyRateEur: 28,
      leadTimeDays: 14,
      bioPt: '',
      bioEn: '',
      isDemoExample: false,
      verified: isAdmin,
      active: true,
    },
  );
  const [specialtiesText, setSpecialtiesText] = useState(
    (existingPartner?.specialties ?? ['Alfaiataria', 'Reaproveitamento de Ganga']).join(', '),
  );
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [quoteDays, setQuoteDays] = useState<Record<string, string>>({});
  const [quoteNotesMap, setQuoteNotesMap] = useState<Record<string, string>>({});
  const [approvingProjectId, setApprovingProjectId] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);

  if (!isPartner && !isAdmin) {
    return (
      <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-2">
        <Briefcase className="w-6 h-6 text-[#8C7355] mx-auto" />
        <p className="text-sm text-[#A82424]">
          {isEn
            ? 'Partner Portal access is restricted to verified partner ateliers and administrators.'
            : 'O acesso ao Portal de Ateliê está reservado a ateliês parceiros verificados e administradores.'}
        </p>
      </div>
    );
  }

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerForm.name.trim()) return;
    await savePartnerProfile({
      ...partnerForm,
      specialties: specialtiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  const handleApproveProject = async (proj: DesignProject) => {
    setPortalError(null);
    setApprovingProjectId(proj.id);
    try {
      const checks = [
        isEn ? 'Physical panels verified' : 'Painéis físicos verificados',
        isEn ? 'Pattern geometry & curves verified' : 'Geometria e curvas de molde validadas',
        isEn ? 'Seam allowances & trims confirmed' : 'Margens de costura e aviamentos confirmados',
      ];
      let approval: AtelierApprovalRecord;
      if (firebaseUser) {
        approval = await requestAtelierProjectApproval({
          projectId: proj.id,
          projectVersion: proj.projectVersion ?? 1,
          checksCompleted: checks,
          conditions: isEn
            ? 'Verified in Partner Atelier Portal.'
            : 'Validado no Portal de Ateliê Parceiro.',
          language,
        });
      } else {
        approval = {
          id: `appr_partner_${Date.now()}`,
          projectId: proj.id,
          approvedByUid: profile.uid,
          approvedByEmail: profile.email,
          approvedByRole: isAdmin ? 'admin' : 'partner',
          approvedAt: new Date().toISOString(),
          projectVersion: proj.projectVersion ?? 1,
          checksCompleted: checks,
          conditions: isEn
            ? 'Preview partner validation.'
            : 'Validação de parceiro em pré-visualização.',
        };
      }
      await applyAtelierApproval(proj.id, approval);
    } catch (err) {
      setPortalError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to approve project.'
            : 'Falha ao emitir validação do projeto.',
      );
    } finally {
      setApprovingProjectId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E5DFD5] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.nav.partner}
        </h1>
        <p className="text-sm text-[#5C564F] max-w-2xl">
          {isEn
            ? 'Manage your real atelier profile, submit binding quotations, issue auditable technical sign-offs, and update production milestones.'
            : 'Gerir o perfil real do ateliê, enviar orçamentos vinculativos, emitir validações técnicas auditáveis e atualizar etapas de confeção.'}
        </p>
      </div>

      {portalError && (
        <div className="border border-[#A82424]/35 bg-[#FEF2F2] p-4 text-xs text-[#A82424]">
          {portalError}
        </div>
      )}

      {/* Partner Profile Editor */}
      <form onSubmit={handleSavePartner} className="bg-white border border-[#E5DFD5] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413]">
          {isEn ? 'Atelier Profile' : 'Perfil do Ateliê Parceiro'}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block text-[#5C564F] mb-1">{isEn ? 'Atelier Name' : 'Nome do Ateliê'}</label>
            <input
              type="text"
              required
              value={partnerForm.name}
              onChange={(e) => setPartnerForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={isEn ? 'e.g. Atelier Chiado' : 'ex.: Atelier Chiado'}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-[#5C564F] mb-1">{isEn ? 'City' : 'Cidade'}</label>
            <input
              type="text"
              value={partnerForm.city}
              onChange={(e) => setPartnerForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-[#5C564F] mb-1">{isEn ? 'Hourly Rate (€/h)' : 'Taxa Horária (€/h)'}</label>
            <input
              type="number"
              min={10}
              step="0.5"
              value={partnerForm.hourlyRateEur}
              onChange={(e) =>
                setPartnerForm((p) => ({ ...p, hourlyRateEur: Number(e.target.value) || 25 }))
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-[#5C564F] mb-1">{isEn ? 'Lead Time (days)' : 'Prazo Médio (dias)'}</label>
            <input
              type="number"
              min={1}
              value={partnerForm.leadTimeDays}
              onChange={(e) =>
                setPartnerForm((p) => ({ ...p, leadTimeDays: Number(e.target.value) || 14 }))
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 font-mono"
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#5C564F] mb-1">
              {isEn ? 'Specialties (comma-separated)' : 'Especialidades (separadas por vírgula)'}
            </label>
            <input
              type="text"
              value={specialtiesText}
              onChange={(e) => setSpecialtiesText(e.target.value)}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-[#5C564F] mb-1">
              {isEn ? 'Atelier Bio (PT)' : 'Descrição do Ateliê (PT)'}
            </label>
            <input
              type="text"
              value={partnerForm.bioPt}
              onChange={(e) => setPartnerForm((p) => ({ ...p, bioPt: e.target.value }))}
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
        >
          {isEn ? 'Save Real Atelier Profile' : 'Guardar Perfil Real de Ateliê'}
        </button>
      </form>

      {/* Technical Review & Professional Sign-Off Queue */}
      <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413]">
          {isEn ? 'Project Technical Reviews' : 'Revisão Técnica de Projetos'} ({projects.length})
        </h2>
        {projects.length === 0 ? (
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'No saved projects awaiting review.' : 'Sem projetos guardados a aguardar revisão.'}
          </p>
        ) : (
          <div className="divide-y divide-[#F2EDE6]">
            {projects.map((proj) => (
              <div key={proj.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#141413]">{proj.title}</p>
                  <p className="text-[#5C564F]">
                    {t.validationStages[proj.validationStage]} ·{' '}
                    {proj.feasibilityReport?.allPanelsPhysicallyMeasured
                      ? isEn
                        ? 'Panels physically measured'
                        : 'Painéis medidos fisicamente'
                      : isEn
                        ? 'Awaiting physical panel measurements'
                        : 'Aguarda medição física dos painéis'}
                  </p>
                </div>
                {proj.atelierApproval ? (
                  <span className="text-[#1B6B4A] inline-flex items-center gap-1 font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    {isEn ? 'Signed Off' : 'Validado'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={approvingProjectId === proj.id}
                    onClick={() => void handleApproveProject(proj)}
                    className="px-3.5 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
                  >
                    {approvingProjectId === proj.id
                      ? t.common.loading
                      : isEn
                        ? 'Issue Technical Sign-Off'
                        : 'Emitir Validação Técnica'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Incoming Quotations to Price */}
      <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413]">
          {isEn ? 'Quotation Requests' : 'Pedidos de Orçamento Recebidos'} ({quotations.length})
        </h2>
        {quotations.length === 0 ? (
          <p className="text-xs text-[#5C564F]">
            {isEn ? 'No quotation requests yet.' : 'Ainda não existem pedidos de orçamento.'}
          </p>
        ) : (
          <div className="space-y-3">
            {quotations.map((q) => (
              <div key={q.id} className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-[#141413]">
                    {q.projectTitle} — {q.atelierName}
                  </span>
                  <span className="font-mono text-[#8C7355]">{q.status}</span>
                </div>
                <div className="grid sm:grid-cols-4 gap-2">
                  <input
                    type="number"
                    step="1"
                    placeholder={`€${q.estimatedTotalEur.toFixed(0)}`}
                    value={quoteAmounts[q.id] ?? ''}
                    onChange={(e) => setQuoteAmounts((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="border border-[#E5DFD5] bg-white px-2.5 py-1.5 font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder={`${q.leadTimeDays}d`}
                    value={quoteDays[q.id] ?? ''}
                    onChange={(e) => setQuoteDays((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="border border-[#E5DFD5] bg-white px-2.5 py-1.5 font-mono"
                  />
                  <input
                    type="text"
                    placeholder={isEn ? 'Quote notes...' : 'Notas do orçamento...'}
                    value={quoteNotesMap[q.id] ?? q.notes}
                    onChange={(e) => setQuoteNotesMap((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="border border-[#E5DFD5] bg-white px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void submitPartnerQuote({
                        quotationId: q.id,
                        quotedTotalEur: Number(quoteAmounts[q.id]) || q.estimatedTotalEur,
                        leadTimeDays: Number(quoteDays[q.id]) || q.leadTimeDays,
                        notes: quoteNotesMap[q.id] ?? q.notes,
                      })
                    }
                    className="px-3 py-1.5 bg-[#141413] text-[#FAF8F5] font-medium hover:bg-[#2B2A27] cursor-pointer"
                  >
                    {isEn ? 'Submit Quote' : 'Enviar Orçamento'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Production Orders Milestone Controls */}
      {orders.length > 0 && (
        <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
          <h2 className="font-editorial text-2xl text-[#141413]">
            {isEn ? 'Production Orders' : 'Encomendas em Produção'} ({orders.length})
          </h2>
          <div className="space-y-3">
            {orders.map((ord) => {
              const currentIdx = ORDER_STEPS.indexOf(ord.productionStatus);
              const nextStep = ORDER_STEPS[currentIdx + 1];
              return (
                <div
                  key={ord.id}
                  className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#141413]">{ord.projectTitle}</p>
                    <p className="text-[#5C564F]">
                      {ord.id} ·{' '}
                      {isEn
                        ? ORDER_STEP_LABELS[ord.productionStatus].en
                        : ORDER_STEP_LABELS[ord.productionStatus].pt}
                    </p>
                  </div>
                  {nextStep && (
                    <button
                      type="button"
                      onClick={() => void advanceOrderStatus(ord.id, nextStep)}
                      className="px-3.5 py-2 border border-[#141413] bg-white text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
                    >
                      {isEn
                        ? `Advance → ${ORDER_STEP_LABELS[nextStep].en}`
                        : `Avançar → ${ORDER_STEP_LABELS[nextStep].pt}`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
