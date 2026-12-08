import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Heart,
  Lock,
  MapPin,
  Package,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import type { DesignProject, Order } from '../../types/studio';

function downloadProjectPackage(project: DesignProject) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atelier-reverie-dossier-${project.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ==================== MY CREATIONS ====================
export const CreationsView: React.FC = () => {
  const {
    t,
    language,
    projects,
    setActiveProjectId,
    setActiveSection,
    startNewCreationSession,
    toggleFavoriteProject,
    removeProject,
  } = useStudio();

  const isEn = language === 'en';

  return (
    <div className="space-y-8">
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
        <div className="grid md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <article key={proj.id} className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-[#8C7355]">
                    {t.targetCategories[proj.brief.targetCategory]} ·{' '}
                    {t.validationStages[proj.validationStage]}
                    {proj.isDemoProject && (
                      <span className="ml-2 font-mono text-[10px] px-1.5 py-0.5 bg-[#F2EDE6] text-[#5C564F]">
                        DEMO
                      </span>
                    )}
                  </p>
                  <h2 className="font-editorial text-2xl text-[#141413]">{proj.title}</h2>
                  {proj.feasibilityReport && (
                    <p className="text-[11px] font-mono text-[#141413]">
                      {t.feasibilityStatuses[proj.feasibilityReport.status]}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void toggleFavoriteProject(proj.id)}
                  aria-label={isEn ? 'Toggle favorite' : 'Marcar favorito'}
                  className="p-2 border border-[#E5DFD5] text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${proj.isFavorite ? 'fill-[#8E1F2A] text-[#8E1F2A]' : 'text-[#5C564F]'}`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-[#1B6B4A]">
                <Lock className="w-3 h-3" />
                <span>
                  {isEn
                    ? `${proj.sourceMaterials.length} source summaries stored · 0 original source photos retained`
                    : `${proj.sourceMaterials.length} resumos de materiais guardados · 0 fotografias originais retidas`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#F2EDE6] text-xs">
                <div>
                  <span className="text-[#5C564F] block">
                    {isEn ? 'Cut' : 'Corte'}
                  </span>
                  <span className="text-[#141413] truncate block">
                    {proj.brief.targetCutLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C564F] block">
                    {isEn ? 'DIY / Atelier Est.' : 'Est. DIY / Ateliê'}
                  </span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    €{(proj.costEstimateDiy?.finalPriceEur ?? 0).toFixed(0)} / €
                    {(proj.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(0)}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C564F] block">
                    {isEn ? 'Diverted' : 'Evitado'}
                  </span>
                  <span className="font-mono tabular-nums text-[#1B6B4A]">
                    ~{proj.sustainability.estimatedTextileWasteAvoidedKg} kg
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    setActiveSection('patterns');
                  }}
                  className="px-3 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  {t.creations.openInPatterns}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    setActiveSection('cost_estimator');
                  }}
                  className="px-3 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  {t.creations.openInCost}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    setActiveSection('orders_quotes');
                  }}
                  className="px-3 py-2 bg-[#141413] text-[#FAF8F5] text-xs hover:bg-[#2B2A27] cursor-pointer"
                >
                  {t.creations.openInQuotes}
                </button>
                <button
                  type="button"
                  onClick={() => downloadProjectPackage(proj)}
                  className="p-2 border border-[#E5DFD5] text-[#5C564F] hover:text-[#141413] cursor-pointer"
                  aria-label={`${t.creations.exportDossier} ${proj.title}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void removeProject(proj.id)}
                  className="p-2 border border-[#E5DFD5] text-[#5C564F] hover:text-[#A82424] cursor-pointer ml-auto"
                  aria-label={`${t.common.delete} ${proj.title}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== UNIFIED QUOTATIONS & ORDERS ====================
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

export const OrdersQuotesView: React.FC = () => {
  const {
    t,
    language,
    activeProject,
    partnerAteliers,
    platformConfig,
    quotations,
    orders,
    requestQuotation,
    approveQuotation,
    advanceOrderStatus,
    startNewCreationSession,
  } = useStudio();

  const isEn = language === 'en';
  const [quoteNotes, setQuoteNotes] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const handleRequestQuote = async (atelierId: string) => {
    if (!activeProject) return;
    const atelier = partnerAteliers.find((a) => a.id === atelierId);
    if (!atelier) return;
    setSubmittingId(atelierId);
    try {
      await requestQuotation({
        project: activeProject,
        atelier,
        estimatedTotalEur: activeProject.costEstimateAtelier?.finalPriceEur ?? 140,
        notes: quoteNotes.trim(),
      });
      setQuoteNotes('');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.atelier.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.atelier.subtitle}</p>
        </div>

        {activeProject && (
          <button
            type="button"
            onClick={() => downloadProjectPackage(activeProject)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.atelier.exportPackageBtn}</span>
          </button>
        )}
      </div>

      {/* Honest Commercial & Integration Disclosures */}
      <div className="grid md:grid-cols-2 gap-4 text-xs">
        <div className="bg-[#F2EDE6] border border-[#E5DFD5] p-4 flex items-start gap-2.5 text-[#5C564F]">
          <AlertTriangle className="w-4 h-4 text-[#8C7355] shrink-0 mt-0.5" />
          <span>{t.atelier.unconfiguredPartnersNotice}</span>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-4 flex items-start gap-2.5 text-[#5C564F]">
          <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
          <span>{t.atelier.paymentNotice}</span>
        </div>
      </div>

      {/* Active Creation Dossier */}
      {activeProject ? (
        <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-[#8C7355]">
                {isEn ? 'Selected Creation Dossier' : 'Dossier da Criação Selecionada'}
              </p>
              <h2 className="font-editorial text-2xl text-[#141413]">{activeProject.title}</h2>
              <p className="text-xs text-[#5C564F] mt-1">
                {isEn ? 'Indicative Atelier Estimate: ' : 'Estimativa Indicativa de Ateliê: '}
                <span className="font-mono tabular-nums text-[#141413] font-medium">
                  €{(activeProject.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(2)}
                </span>
              </p>
            </div>
            <span className="text-xs font-mono text-[#5C564F]">
              {t.validationStages[activeProject.validationStage]}
            </span>
          </div>

          <div>
            <label htmlFor="atelier-notes" className="block text-xs text-[#5C564F] mb-1">
              {isEn
                ? 'Tailoring Notes for Quotation Dossier (optional)'
                : 'Notas de Confeção para o Pedido de Orçamento (opcional)'}
            </label>
            <input
              id="atelier-notes"
              type="text"
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. Desired deadline, fitting request, lining preference...'
                  : 'Ex.: Prazo pretendido, prova intermédia, preferência de forro...'
              }
              className="w-full border border-[#E5DFD5] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#141413]"
            />
          </div>
        </section>
      ) : (
        <div className="bg-white border border-[#E5DFD5] p-8 text-center space-y-3">
          <p className="text-sm text-[#5C564F]">{t.patterns.noProjectSelected}</p>
          <button
            type="button"
            onClick={startNewCreationSession}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.dashboard.startCreationCta}
          </button>
        </div>
      )}

      {/* Demonstration Example Ateliers Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {partnerAteliers.map((atelier) => (
          <article
            key={atelier.id}
            className="bg-white border border-[#E5DFD5] p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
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

            <div className="space-y-3 pt-4 border-t border-[#E5DFD5]">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[#5C564F]">€{atelier.hourlyRateEur.toFixed(2)}/h</span>
                <span className="text-[#141413]">
                  ~{atelier.leadTimeDays} {isEn ? 'days' : 'dias'}
                </span>
              </div>
              <button
                type="button"
                disabled={!activeProject || submittingId === atelier.id}
                onClick={() => void handleRequestQuote(atelier.id)}
                className="w-full py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] disabled:opacity-50 cursor-pointer"
              >
                {submittingId === atelier.id ? t.common.loading : t.atelier.requestQuoteBtn}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Quotations List */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413] font-normal">
          {t.atelier.quotationsTitle} ({quotations.length})
        </h2>

        {quotations.length === 0 ? (
          <p className="text-xs text-[#5C564F] bg-white border border-[#E5DFD5] p-6">
            {isEn
              ? 'No quotation requests logged yet. Select an example atelier above or export your JSON technical dossier.'
              : 'Ainda não existem pedidos de orçamento registados. Seleciona um exemplo acima ou exporta o teu dossier técnico JSON.'}
          </p>
        ) : (
          <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                  <th className="py-3 px-4 font-medium">{isEn ? 'Creation' : 'Criação'}</th>
                  <th className="py-3 px-3 font-medium">Ateliê</th>
                  <th className="py-3 px-3 font-medium text-right">
                    {isEn ? 'Indicative / Quoted' : 'Estimado / Proposto'}
                  </th>
                  <th className="py-3 px-3 font-medium">{isEn ? 'Status' : 'Estado'}</th>
                  <th className="py-3 px-4 font-medium text-right">{isEn ? 'Action' : 'Ação'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6]">
                {quotations.map((q) => (
                  <tr key={q.id}>
                    <td className="py-3.5 px-4 font-medium text-[#141413]">
                      {q.projectTitle}
                      {q.isDemoSimulation && (
                        <span className="ml-2 font-mono text-[10px] px-1.5 py-0.5 bg-[#F2EDE6] text-[#8C7355]">
                          {isEn ? 'SIMULATION' : 'SIMULAÇÃO'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-[#5C564F]">{q.atelierName}</td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#141413]">
                      {q.quotedTotalEur !== null
                        ? `€${q.quotedTotalEur.toFixed(2)}`
                        : `~€${q.estimatedTotalEur.toFixed(2)}`}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[#8C7355]">{q.status}</td>
                    <td className="py-3.5 px-4 text-right">
                      {q.status === 'approved' ? (
                        <span className="text-[#1B6B4A] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isEn ? 'Recorded' : 'Registado'}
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
      </section>

      {/* Orders Tracking */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl text-[#141413] font-normal">
          {t.atelier.ordersTitle} ({orders.length})
        </h2>

        {orders.length === 0 ? (
          <div className="bg-white border border-[#E5DFD5] p-8 text-center space-y-2">
            <Package className="w-5 h-5 text-[#8C7355] mx-auto" />
            <p className="text-xs text-[#5C564F]">
              {isEn
                ? 'No tailoring orders recorded yet.'
                : 'Ainda não existem encomendas de confeção registadas.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((ord) => {
              const currentIdx = ORDER_STEPS.indexOf(ord.productionStatus);
              const nextStep = ORDER_STEPS[currentIdx + 1];
              return (
                <article key={ord.id} className="bg-white border border-[#E5DFD5] p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-[#8C7355]">
                        {ord.id} · {ord.atelierName}
                        {ord.isDemoSimulation && (
                          <span className="ml-2 px-1.5 py-0.5 bg-[#F2EDE6] text-[#8C7355]">
                            {isEn ? 'DEMO SIMULATION' : 'SIMULAÇÃO DEMO'}
                          </span>
                        )}
                      </p>
                      <h3 className="font-editorial text-2xl text-[#141413]">{ord.projectTitle}</h3>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-xl text-[#141413] tabular-nums">
                        €{ord.totalPriceEur.toFixed(2)}
                      </p>
                      <p className="text-xs text-[#5C564F]">
                        {isEn
                          ? PAYMENT_STATUS_LABELS[ord.paymentStatus].en
                          : PAYMENT_STATUS_LABELS[ord.paymentStatus].pt}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2">
                    {ORDER_STEPS.map((step, idx) => {
                      const reached = idx <= currentIdx;
                      return (
                        <div key={step} className="space-y-1">
                          <div className={`h-1.5 ${reached ? 'bg-[#141413]' : 'bg-[#E5DFD5]'}`} />
                          <p
                            className={`text-[10px] truncate ${
                              reached ? 'text-[#141413] font-medium' : 'text-[#5C564F]'
                            }`}
                          >
                            {isEn ? ORDER_STEP_LABELS[step].en : ORDER_STEP_LABELS[step].pt}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {nextStep && (
                    <div className="pt-3 border-t border-[#F2EDE6] flex justify-end">
                      <button
                        type="button"
                        onClick={() => void advanceOrderStatus(ord.id, nextStep)}
                        className="px-4 py-2 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] cursor-pointer"
                      >
                        {isEn
                          ? `Advance Demo Milestone → ${ORDER_STEP_LABELS[nextStep].en}`
                          : `Avançar Etapa (Demo) → ${ORDER_STEP_LABELS[nextStep].pt}`}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
