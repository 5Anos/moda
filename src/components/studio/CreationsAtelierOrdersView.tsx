import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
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
    toggleFavoriteProject,
    removeProject,
  } = useStudio();

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E5DFD5] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.creations.title}
        </h1>
        <p className="text-sm text-[#5C564F] max-w-2xl">{t.creations.subtitle}</p>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
          <h2 className="font-editorial text-2xl text-[#141413]">{t.creations.emptyTitle}</h2>
          <p className="text-sm text-[#5C564F] max-w-xl mx-auto">{t.creations.emptyDesc}</p>
          <button
            type="button"
            onClick={() => setActiveSection('designer')}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.nav.designer}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <article key={proj.id} className="bg-white border border-[#E5DFD5] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-[#8C7355]">
                    {t.validationStages[proj.validationStage]}
                    {proj.feasibilityReport && (
                      <>
                        {' · '}
                        <span className="font-mono text-[#141413]">
                          {t.feasibilityStatuses[proj.feasibilityReport.status]}
                        </span>
                      </>
                    )}
                  </p>
                  <h2 className="font-editorial text-2xl text-[#141413]">{proj.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleFavoriteProject(proj.id)}
                  aria-label={language === 'en' ? 'Toggle favorite' : 'Marcar favorito'}
                  className="p-2 border border-[#E5DFD5] text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${proj.isFavorite ? 'fill-[#8E1F2A] text-[#8E1F2A]' : 'text-[#5C564F]'}`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#F2EDE6] text-xs">
                <div>
                  <span className="text-[#5C564F] block">
                    {language === 'en' ? 'Garments' : 'Peças'}
                  </span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    {proj.sustainability.garmentsReusedCount}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C564F] block">
                    {language === 'en' ? 'DIY / Atelier' : 'DIY / Ateliê'}
                  </span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    €{(proj.costEstimateDiy?.finalPriceEur ?? 0).toFixed(0)} / €
                    {(proj.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(0)}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C564F] block">
                    {language === 'en' ? 'Diverted' : 'Evitado'}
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
                    setActiveSection('designer');
                  }}
                  className="px-3 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  {t.creations.openInDesigner}
                </button>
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
                  className="px-3 py-2 bg-[#141413] text-[#FAF8F5] text-xs hover:bg-[#2B2A27] cursor-pointer"
                >
                  {t.creations.openInCost}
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

// ==================== ATELIER SERVICES ====================
export const AtelierServicesView: React.FC = () => {
  const {
    t,
    language,
    activeProject,
    partnerAteliers,
    quotations,
    requestQuotation,
    approveQuotation,
    reserveMaterialsForProject,
    consumeMaterialsForProject,
    setActiveSection,
  } = useStudio();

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
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadProjectPackage(activeProject)}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.atelier.exportPackageBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Project Package & Inventory Controls */}
      {activeProject ? (
        <section className="bg-white border border-[#E5DFD5] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-[#8C7355]">
                {language === 'en' ? 'Active Project Package' : 'Dossier de Projeto Ativo'}
              </p>
              <h2 className="font-editorial text-2xl text-[#141413]">{activeProject.title}</h2>
              <p className="text-xs text-[#5C564F] mt-1">
                {language === 'en' ? 'Estimated Atelier Price: ' : 'Estimativa Ateliê: '}
                <span className="font-mono tabular-nums text-[#141413] font-medium">
                  €{(activeProject.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(2)}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={activeProject.materialsReserved}
                onClick={() => void reserveMaterialsForProject(activeProject.id)}
                className="px-3.5 py-2 border border-[#E5DFD5] text-xs text-[#141413] hover:bg-[#FAF8F5] disabled:opacity-50 cursor-pointer"
              >
                {activeProject.materialsReserved
                  ? language === 'en'
                    ? 'Materials Reserved'
                    : 'Materiais Reservados'
                  : t.atelier.reserveMaterials}
              </button>
              <button
                type="button"
                disabled={activeProject.materialsConsumed}
                onClick={() => void consumeMaterialsForProject(activeProject.id)}
                className="px-3.5 py-2 border border-[#141413] text-xs text-[#141413] hover:bg-[#F2EDE6] disabled:opacity-50 cursor-pointer"
              >
                {activeProject.materialsConsumed
                  ? language === 'en'
                    ? 'Consumption Confirmed'
                    : 'Consumo Confirmado'
                  : t.atelier.confirmConsumption}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="atelier-notes" className="block text-xs text-[#5C564F] mb-1">
              {language === 'en'
                ? 'Tailoring Notes for Partner Ateliers (optional)'
                : 'Notas de Confeção para os Ateliês Parceiros (opcional)'}
            </label>
            <input
              id="atelier-notes"
              type="text"
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder={
                language === 'en'
                  ? 'e.g. Preferred deadline, fitting request, lining preference...'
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
            onClick={() => setActiveSection('designer')}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.nav.designer}
          </button>
        </div>
      )}

      {/* Partner Ateliers Grid */}
      <div className="grid md:grid-cols-3 gap-6">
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
                <span className="font-mono tabular-nums">
                  ★ {atelier.rating.toFixed(1)} · {atelier.completedProjects}
                </span>
              </div>
              <h3 className="font-editorial text-2xl text-[#141413]">{atelier.name}</h3>
              <p className="text-xs text-[#5C564F] leading-relaxed">
                {language === 'en' ? atelier.bioEn : atelier.bioPt}
              </p>
              <p className="text-[11px] text-[#8C7355]">{atelier.specialties.join(' · ')}</p>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E5DFD5]">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-[#5C564F]">€{atelier.hourlyRateEur.toFixed(2)}/h</span>
                <span className="text-[#141413]">
                  ~{atelier.leadTimeDays} {language === 'en' ? 'days' : 'dias'}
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
            {language === 'en'
              ? 'No quotations requested yet. Choose a partner atelier above to send your technical project dossier.'
              : 'Ainda não solicitaste orçamentos. Seleciona um ateliê parceiro acima para enviar o teu dossier técnico.'}
          </p>
        ) : (
          <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                  <th className="py-3 px-4 font-medium">
                    {language === 'en' ? 'Project' : 'Projeto'}
                  </th>
                  <th className="py-3 px-3 font-medium">Ateliê</th>
                  <th className="py-3 px-3 font-medium text-right">
                    {language === 'en' ? 'Quoted Total' : 'Valor Proposto'}
                  </th>
                  <th className="py-3 px-3 font-medium text-right">
                    {language === 'en' ? 'Lead Time' : 'Prazo'}
                  </th>
                  <th className="py-3 px-3 font-medium">
                    {language === 'en' ? 'Status' : 'Estado'}
                  </th>
                  <th className="py-3 px-4 font-medium text-right">
                    {language === 'en' ? 'Action' : 'Ação'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6]">
                {quotations.map((q) => (
                  <tr key={q.id}>
                    <td className="py-3.5 px-4 font-medium text-[#141413]">{q.projectTitle}</td>
                    <td className="py-3.5 px-3 text-[#5C564F]">{q.atelierName}</td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#141413]">
                      €{q.quotedTotalEur.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#5C564F]">
                      {q.leadTimeDays}d
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[#8C7355]">{q.status}</td>
                    <td className="py-3.5 px-4 text-right">
                      {q.status === 'approved' ? (
                        <span className="text-[#1B6B4A] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {language === 'en' ? 'Ordered' : 'Encomendado'}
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
    </div>
  );
};

// ==================== ORDERS ====================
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
  pending_gateway_config: { pt: 'Pagamento via ateliê (Stripe por configurar)', en: 'Payment via atelier (Stripe pending setup)' },
  awaiting_payment: { pt: 'A aguardar pagamento', en: 'Awaiting payment' },
  paid: { pt: 'Pago', en: 'Paid' },
};

export const OrdersView: React.FC = () => {
  const { t, language, orders, advanceOrderStatus, setActiveSection } = useStudio();

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E5DFD5] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
          {t.atelier.ordersTitle}
        </h1>
        <p className="text-xs text-[#5C564F] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0" />
          <span>{t.atelier.paymentNotice}</span>
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
          <Package className="w-6 h-6 text-[#8C7355] mx-auto" />
          <p className="text-sm text-[#5C564F]">
            {language === 'en'
              ? 'No production orders placed yet. Approve a partner atelier quotation to start production tracking.'
              : 'Ainda não existem encomendas de confeção. Aprova um orçamento na secção Serviços de Ateliê para iniciar o acompanhamento.'}
          </p>
          <button
            type="button"
            onClick={() => setActiveSection('atelier')}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
          >
            {t.nav.atelier}
          </button>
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
                    </p>
                    <h2 className="font-editorial text-2xl text-[#141413]">{ord.projectTitle}</h2>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-xl text-[#141413] tabular-nums">
                      €{ord.totalPriceEur.toFixed(2)}
                    </p>
                    <p className="text-xs text-[#5C564F]">
                      {language === 'en'
                        ? PAYMENT_STATUS_LABELS[ord.paymentStatus].en
                        : PAYMENT_STATUS_LABELS[ord.paymentStatus].pt}
                    </p>
                  </div>
                </div>

                {/* Production Milestone Stepper */}
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2">
                  {ORDER_STEPS.map((step, idx) => {
                    const reached = idx <= currentIdx;
                    return (
                      <div key={step} className="space-y-1">
                        <div
                          className={`h-1.5 ${reached ? 'bg-[#141413]' : 'bg-[#E5DFD5]'}`}
                        />
                        <p
                          className={`text-[10px] truncate ${
                            reached ? 'text-[#141413] font-medium' : 'text-[#5C564F]'
                          }`}
                        >
                          {language === 'en' ? ORDER_STEP_LABELS[step].en : ORDER_STEP_LABELS[step].pt}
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
                      {language === 'en'
                        ? `Advance Milestone → ${ORDER_STEP_LABELS[nextStep].en}`
                        : `Avançar Etapa → ${ORDER_STEP_LABELS[nextStep].pt}`}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
