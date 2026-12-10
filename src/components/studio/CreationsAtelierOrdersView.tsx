import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Lock,
  MapPin,
  Package,
  Plus,
  Ruler,
  Scissors,
  Search,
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
import {
  classifyProjectLifecycleStatus,
  filterAndSortProjects,
  type ProjectLifecycleFilter,
  type ProjectSortOrder,
} from '../../lib/authValidation';
import { STUDIO_ASSETS } from '../../data/seedStudio';
import { formatEur } from '../../lib/billingCatalog';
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
    pt: 'Pagamento online ainda não ativo — nenhuma cobrança efetuada',
    en: 'Online payment not yet active — no charge made',
  },
  awaiting_payment: { pt: 'Valor em aberto — a aguardar pagamento', en: 'Balance due — awaiting payment' },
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
    toggleFavoriteProject,
    removeProject,
    startNewCreationSession,
  } = useStudio();

  const isEn = language === 'en';
  const [quoteNotes, setQuoteNotes] = useState('');
  const [submittingAtelierId, setSubmittingAtelierId] = useState<string | null>(null);
  const [checkoutBusyId, setCheckoutBusyId] = useState<string | null>(null);
  const [paymentSummary, setPaymentSummary] = useState<{
    orderId: string;
    title: string;
    atelierName: string;
    amountEur: number;
    note: string;
  } | null>(null);

  // Reference 5: Filter, Search, Sort & Grid/List controls (backed by real project data)
  const [filterTab, setFilterTab] = useState<ProjectLifecycleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ProjectSortOrder>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const workspaceRef = useRef<HTMLElement | null>(null);

  const filterCounts = useMemo(() => {
    let inProgress = 0;
    let completed = 0;
    let favorites = 0;
    for (const p of projects) {
      const status = classifyProjectLifecycleStatus(p, quotations, orders);
      if (status === 'completed') completed += 1;
      else inProgress += 1;
      if (p.isFavorite) favorites += 1;
    }
    return {
      all: projects.length,
      in_progress: inProgress,
      completed,
      favorites,
    };
  }, [orders, projects, quotations]);

  const filteredProjects = useMemo(
    () =>
      filterAndSortProjects({
        projects,
        quotations,
        orders,
        filter: filterTab,
        query: searchQuery,
        sort: sortBy,
      }),
    [filterTab, orders, projects, quotations, searchQuery, sortBy],
  );

  const formatProjectDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(isEn ? 'en-GB' : 'pt-PT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleOpenProjectCard = (projectId: string) => {
    setActiveProjectId(projectId);
    setTimeout(() => {
      workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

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
    setPaymentSummary(null);
    if (!firebaseUser) {
      setPaymentSummary({
        orderId: order.id,
        title: order.projectTitle,
        atelierName: order.atelierName,
        amountEur: order.totalPriceEur,
        note: isEn
          ? 'Online payment is not yet active and you are in Preview Mode. No charge has been made — when payments are enabled, sign in to settle this amount.'
          : 'O sistema de pagamento online ainda não está ativo e encontra-se em Modo de Demonstração. Nenhuma cobrança foi efetuada — este é o valor total a pagar quando o pagamento for ativado.',
      });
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
        setPaymentSummary({
          orderId: order.id,
          title: order.projectTitle,
          atelierName: order.atelierName,
          amountEur: res.amountDueEur ?? order.totalPriceEur,
          note:
            res.reason ||
            (isEn
              ? 'Online payment processing is not yet active on this server. No charge has been made.'
              : 'O sistema de pagamento online ainda não está ativo neste servidor. Nenhuma cobrança foi efetuada.'),
        });
      }
    } finally {
      setCheckoutBusyId(null);
    }
  };

  const filterTabs: Array<{ id: ProjectLifecycleFilter; label: string; count: number }> = [
    { id: 'all', label: isEn ? 'All Projects' : 'Todos os Projetos', count: filterCounts.all },
    { id: 'in_progress', label: isEn ? 'In progress' : 'Em criação', count: filterCounts.in_progress },
    { id: 'completed', label: isEn ? 'Completed' : 'Concluídos', count: filterCounts.completed },
    { id: 'favorites', label: isEn ? 'Favorites' : 'Favoritos', count: filterCounts.favorites },
  ];

  return (
    <div className="space-y-7">
      {/* Editorial Archive Header Banner (Reference 5) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E3DBD0] bg-[#F6F1E8] min-h-[192px] sm:min-h-[212px] flex items-center">
        <img
          src={STUDIO_ASSETS.editorialBannerProjects}
          alt={isEn ? 'Natural linen, wooden thread spool, and measuring tape' : 'Linho natural, bobina de linha e fita métrica'}
          className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b md:bg-gradient-to-r from-[#F6F1E8]/96 via-[#F6F1E8]/92 to-[#F6F1E8]/74 md:from-[#F6F1E8] md:via-[#F6F1E8]/95 md:via-54% md:to-[#F6F1E8]/12 pointer-events-none"
        />
        <div className="relative z-10 w-full px-6 sm:px-9 py-7 sm:py-8">
          <div className="max-w-xl space-y-3">
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.75rem] text-[#1D1C19] font-normal leading-tight tracking-tight">
              {isEn ? 'My Projects' : 'Os Meus Projetos'}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#4E483F] leading-relaxed max-w-lg">
              {isEn
                ? 'Your creation archive. Find every saved project, follow its progress, and resume whenever you wish.'
                : 'O seu arquivo de criações. Aqui encontra todos os projetos que guardou, acompanha o seu estado e retoma sempre que quiser.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={startNewCreationSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? 'Create new piece' : 'Criar nova peça'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {projects.length === 0 ? (
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-12 text-center space-y-4">
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] font-normal">
            {t.creations.emptyTitle}
          </h2>
          <p className="text-sm text-[#5F5950] max-w-xl mx-auto leading-relaxed">
            {t.creations.emptyDesc}
          </p>
          <button
            type="button"
            onClick={startNewCreationSession}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-sm font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isEn ? 'Start first creation' : 'Iniciar primeira criação'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Filter Tabs + Search + Sort + Grid/List Controls (Reference 5) */}
          <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-[#E3DBD0] pb-5">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={isEn ? 'Filter projects' : 'Filtrar projetos'}>
              {filterTabs.map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#3A4222] text-[#FAF7F2]'
                        : 'text-[#5F5950] hover:text-[#1D1C19] hover:bg-[#EFE9DE]/70'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial min-w-[210px]">
                <Search className="w-4 h-4 text-[#7A7368] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search project...' : 'Pesquisar projeto...'}
                  aria-label={isEn ? 'Search project' : 'Pesquisar projeto'}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#FDFBF7] border border-[#DDD4C6] text-xs text-[#1D1C19] placeholder:text-[#9A9185] focus:border-[#3A4222] focus:outline-none"
                />
              </div>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ProjectSortOrder)}
                aria-label={isEn ? 'Sort projects' : 'Ordenar projetos'}
                className="px-3 py-2 rounded-lg bg-[#FDFBF7] border border-[#DDD4C6] text-xs text-[#1D1C19] focus:border-[#3A4222] focus:outline-none cursor-pointer"
              >
                <option value="recent">
                  {isEn ? 'Sort by: Most recent' : 'Ordenar por: Mais recentes'}
                </option>
                <option value="oldest">
                  {isEn ? 'Sort by: Oldest' : 'Ordenar por: Mais antigos'}
                </option>
                <option value="title">
                  {isEn ? 'Sort by: Name A–Z' : 'Ordenar por: Nome A–Z'}
                </option>
              </select>

              {/* Grid / List Toggle */}
              <div className="inline-flex rounded-lg border border-[#DDD4C6] overflow-hidden bg-[#FDFBF7]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label={isEn ? 'Grid view' : 'Vista em grelha'}
                  aria-pressed={viewMode === 'grid'}
                  className={`p-2 transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#3A4222] text-[#FAF7F2]'
                      : 'text-[#5F5950] hover:text-[#1D1C19]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label={isEn ? 'List view' : 'Vista em lista'}
                  aria-pressed={viewMode === 'list'}
                  className={`p-2 transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[#3A4222] text-[#FAF7F2]'
                      : 'text-[#5F5950] hover:text-[#1D1C19]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Editorial Project Cards Archive */}
          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-8 text-center space-y-2">
              <p className="font-editorial text-xl text-[#1D1C19]">
                {isEn ? 'No projects match this filter.' : 'Nenhum projeto corresponde a este filtro.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilterTab('all');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-[#3A4222] underline cursor-pointer"
              >
                {isEn ? 'Show all projects' : 'Mostrar todos os projetos'}
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredProjects.map((proj) => {
                const isSelected = activeProject?.id === proj.id;
                const lifecycle = classifyProjectLifecycleStatus(proj, quotations, orders);
                const projConcept =
                  proj.concepts.find((c) => c.id === proj.selectedConceptId) ?? proj.concepts[0];
                const sourceSummary =
                  proj.sourceMaterials.length > 0
                    ? isEn
                      ? `From ${proj.sourceMaterials.length} ${
                          proj.sourceMaterials.length === 1 ? 'piece' : 'pieces'
                        }: ${proj.sourceMaterials
                          .slice(0, 2)
                          .map((m) => m.name)
                          .join(' & ')}`
                      : `A partir de ${proj.sourceMaterials.length} ${
                          proj.sourceMaterials.length === 1 ? 'peça' : 'peças'
                        }: ${proj.sourceMaterials
                          .slice(0, 2)
                          .map((m) => m.name)
                          .join(' e ')}`
                    : `${t.targetCategories[proj.brief.targetCategory]} · ${proj.brief.targetSize ?? 'M'}`;

                return (
                  <article
                    key={proj.id}
                    className={`group rounded-2xl bg-[#FDFBF7] border overflow-hidden flex flex-col transition-all ${
                      isSelected
                        ? 'border-[#3A4222] ring-2 ring-[#3A4222]/20 shadow-sm'
                        : 'border-[#E3DBD0] hover:border-[#3A4222]/50 hover:shadow-sm'
                    }`}
                  >
                    {/* Tall Editorial Visual Preview */}
                    <div
                      onClick={() => handleOpenProjectCard(proj.id)}
                      className="relative aspect-[4/4.1] bg-[#EFE9DE] overflow-hidden cursor-pointer flex items-center justify-center"
                    >
                      {proj.acceptedVisualUrl ? (
                        <StudioImage
                          src={proj.acceptedVisualUrl}
                          alt={proj.title}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : projConcept ? (
                        <div className="w-full h-full p-5 flex items-center justify-center bg-[#F4EFE6]">
                          <TechnicalFlatIllustration
                            concept={projConcept}
                            view="front"
                            targetCategory={proj.brief.targetCategory}
                          />
                        </div>
                      ) : null}

                      {/* Lifecycle Status Badge */}
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium shadow-xs ${
                          lifecycle === 'completed'
                            ? 'bg-[#3A4222] text-[#FAF7F2]'
                            : lifecycle === 'awaiting_quote'
                              ? 'bg-[#FAF7F2]/95 text-[#3A4222] border border-[#E3DBD0]'
                              : 'bg-[#FAF7F2]/95 text-[#1D1C19] border border-[#E3DBD0]'
                        }`}
                      >
                        {lifecycle === 'completed' ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>
                          {lifecycle === 'completed'
                            ? isEn
                              ? 'Completed'
                              : 'Concluído'
                            : lifecycle === 'awaiting_quote'
                              ? isEn
                                ? 'Awaiting quote'
                                : 'A aguardar orçamento'
                              : isEn
                                ? 'In progress'
                                : 'Em criação'}
                        </span>
                      </span>

                      {/* Favorite & Delete Quick Controls */}
                      <div
                        className="absolute top-3 right-3 flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void toggleFavoriteProject(proj.id)}
                          aria-label={isEn ? 'Toggle favorite' : 'Marcar favorito'}
                          className="w-7 h-7 rounded-full bg-[#FDFBF7]/92 border border-[#E3DBD0] flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              proj.isFavorite
                                ? 'fill-[#8E1F2A] text-[#8E1F2A]'
                                : 'text-[#5F5950]'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeProject(proj.id)}
                          aria-label={`${t.common.delete} ${proj.title}`}
                          className="w-7 h-7 rounded-full bg-[#FDFBF7]/92 border border-[#E3DBD0] flex items-center justify-center text-[#5F5950] hover:text-[#9E2A2B] hover:bg-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <h2 className="font-editorial text-xl text-[#1D1C19] leading-snug line-clamp-1">
                          {proj.title}
                        </h2>
                        <p className="text-xs text-[#5F5950] leading-relaxed line-clamp-2">
                          {sourceSummary}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EFE9DE]">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7A7368]">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{formatProjectDate(proj.createdAt)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenProjectCard(proj.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222]'
                              : 'bg-white text-[#1D1C19] border-[#DDD4C6] hover:border-[#3A4222] hover:text-[#3A4222]'
                          }`}
                        >
                          <span>{isEn ? 'Open project' : 'Abrir projeto'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            /* List View */
            <section className="space-y-3">
              {filteredProjects.map((proj) => {
                const isSelected = activeProject?.id === proj.id;
                const lifecycle = classifyProjectLifecycleStatus(proj, quotations, orders);
                const projConcept =
                  proj.concepts.find((c) => c.id === proj.selectedConceptId) ?? proj.concepts[0];

                return (
                  <article
                    key={proj.id}
                    className={`rounded-2xl bg-[#FDFBF7] border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'border-[#3A4222] ring-2 ring-[#3A4222]/20'
                        : 'border-[#E3DBD0] hover:border-[#3A4222]/50'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-16 rounded-xl bg-[#EFE9DE] border border-[#E3DBD0] overflow-hidden shrink-0 flex items-center justify-center">
                        {proj.acceptedVisualUrl ? (
                          <StudioImage
                            src={proj.acceptedVisualUrl}
                            alt={proj.title}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : projConcept ? (
                          <div className="w-full h-full p-1.5">
                            <TechnicalFlatIllustration
                              concept={projConcept}
                              view="front"
                              targetCategory={proj.brief.targetCategory}
                            />
                          </div>
                        ) : null}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-editorial text-xl text-[#1D1C19] truncate">
                            {proj.title}
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                              lifecycle === 'completed'
                                ? 'bg-[#3A4222] text-[#FAF7F2]'
                                : 'bg-[#EFE9DE] text-[#5F5950]'
                            }`}
                          >
                            {lifecycle === 'completed'
                              ? isEn
                                ? 'Completed'
                                : 'Concluído'
                              : lifecycle === 'awaiting_quote'
                                ? isEn
                                  ? 'Awaiting quote'
                                  : 'A aguardar orçamento'
                                : isEn
                                  ? 'In progress'
                                  : 'Em criação'}
                          </span>
                        </div>
                        <p className="text-xs text-[#5F5950] truncate">
                          {t.targetCategories[proj.brief.targetCategory]} ({proj.brief.targetSize ?? 'M'}) ·{' '}
                          {proj.sourceMaterials.length} {isEn ? 'materials · 0 stored photos' : 'materiais · 0 fotos guardadas'} ·{' '}
                          {formatProjectDate(proj.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono text-[#5F5950] mr-1 tabular-nums">
                        €{(proj.costEstimateAtelier?.finalPriceEur ?? 0).toFixed(0)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleFavoriteProject(proj.id)}
                        aria-label={isEn ? 'Toggle favorite' : 'Marcar favorito'}
                        className="p-2 rounded-lg border border-[#DDD4C6] bg-white hover:bg-[#F7F3EC] cursor-pointer"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            proj.isFavorite ? 'fill-[#8E1F2A] text-[#8E1F2A]' : 'text-[#5F5950]'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeProject(proj.id)}
                        aria-label={`${t.common.delete} ${proj.title}`}
                        className="p-2 rounded-lg border border-[#DDD4C6] bg-white text-[#5F5950] hover:text-[#9E2A2B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenProjectCard(proj.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222]'
                            : 'bg-white text-[#1D1C19] border-[#DDD4C6] hover:border-[#3A4222]'
                        }`}
                      >
                        <span>{isEn ? 'Open project' : 'Abrir projeto'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {/* UNIFIED PROJECT WORKSPACE (5 Contextual Tabs) */}
          {activeProject && selectedConcept && (
            <section ref={workspaceRef} className="space-y-6 pt-4 scroll-mt-6">
              <div className="rounded-2xl bg-[#FDFBF7] border border-[#3A4222]/35 p-5 sm:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-[#7A6347]">
                      {t.targetCategories[activeProject.brief.targetCategory]} ·{' '}
                      {isEn ? 'Target Size' : 'Tamanho Alvo'} {activeProject.brief.targetSize ?? 'M'} ·{' '}
                      {t.validationStages[activeProject.validationStage]}
                    </p>
                    <h2 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] mt-0.5 font-normal">
                      {activeProject.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadProjectPackage(activeProject)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#3A4222] bg-white text-xs font-medium text-[#3A4222] hover:bg-[#E9ECE0] transition-colors cursor-pointer"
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
                  className="flex flex-wrap gap-2 border-t border-[#E3DBD0] pt-4"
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
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3A4222] text-[#FAF7F2] border-[#3A4222]'
                            : 'bg-[#F7F3EC] text-[#5F5950] border-[#E3DBD0] hover:text-[#1D1C19] hover:border-[#3A4222]/50'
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
                  <div className="lg:col-span-5 min-w-0 rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5 space-y-4">
                    <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] min-h-[320px] flex items-center justify-center overflow-hidden">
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
                          className="w-6 h-6 rounded-md border border-[#E3DBD0]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <span className="text-xs text-[#5F5950] ml-1">
                        {selectedConcept.cutLabel}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-7 min-w-0 rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-6 space-y-5">
                    <div>
                      <p className="text-xs text-[#7A6347]">
                        {t.styles[selectedConcept.style]} · {selectedConcept.silhouette}
                      </p>
                      <h3 className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] mt-1 font-normal">
                        {selectedConcept.name}
                      </h3>
                      <p className="text-sm text-[#5F5950] mt-2 leading-relaxed">
                        {selectedConcept.description}
                      </p>
                    </div>

                    {selectedConcept.creativeEngine && (
                      <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-[#1D1C19]">
                            {selectedConcept.creativeEngine.constructionTemplateName}
                          </p>
                          <span className="font-mono font-semibold text-[#2F4F2F]">
                            {isEn ? 'Compatibility' : 'Compatibilidade'}:{' '}
                            {selectedConcept.creativeEngine.compatibilityScore}/100
                          </span>
                        </div>
                        <p className="text-[#5F5950]">
                          {selectedConcept.creativeEngine.seamArchitecture} ·{' '}
                          {selectedConcept.creativeEngine.closureSpec}
                        </p>
                        {selectedConcept.creativeEngine.preservedSourceDetails.length > 0 && (
                          <p className="text-[#5F5950]">
                            <span className="text-[#1D1C19] font-medium">
                              {isEn ? 'Preserved details:' : 'Detalhes preservados:'}
                            </span>{' '}
                            {selectedConcept.creativeEngine.preservedSourceDetails.join(' · ')}
                          </p>
                        )}
                        <p className="text-[11px] text-[#7A6347]">
                          {selectedConcept.creativeEngine.visualDisclosure}
                        </p>
                      </div>
                    )}

                    {selectedConcept.refinementHistory.length > 0 && (
                      <div className="rounded-xl border border-[#E3DBD0] bg-white p-3.5 text-xs space-y-1">
                        <p className="font-medium text-[#1D1C19]">
                          {isEn ? 'Design Refinement History' : 'Histórico de Refinamentos do Design'}
                        </p>
                        {selectedConcept.refinementHistory.map((step, i) => (
                          <p key={i} className="text-[#5F5950]">
                            {i + 1}. {step}
                          </p>
                        ))}
                      </div>
                    )}

                    {activeProject.atelierApproval && (
                      <div className="rounded-xl border border-[#C6DEC9] bg-[#F1F6F2] p-4 text-xs space-y-1">
                        <p className="font-medium text-[#2F5A3B] inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          <span>
                            {isEn ? 'Professional Atelier Validation Issued' : 'Validação Profissional de Ateliê Emitida'}
                          </span>
                        </p>
                        <p className="text-[#5F5950]">
                          {activeProject.atelierApproval.approvedByEmail} ({activeProject.atelierApproval.approvedByRole}) ·{' '}
                          {new Date(activeProject.atelierApproval.approvedAt).toLocaleDateString(language)}
                        </p>
                        <p className="text-[#5F5950]">{activeProject.atelierApproval.conditions}</p>
                      </div>
                    )}

                    <div className="space-y-2 border-t border-[#E3DBD0] pt-4">
                      <p className="text-xs font-medium text-[#1D1C19]">
                        {isEn ? 'Sewing Sequence' : 'Sequência de Costura'}
                      </p>
                      <ol className="space-y-1.5 text-xs text-[#5F5950]">
                        {selectedConcept.sewingSequence.map((step, i) => (
                          <li key={i} className="flex gap-2">
                            <Scissors className="w-3.5 h-3.5 text-[#3A4222] shrink-0 mt-0.5" />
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
                  <div className="rounded-xl bg-[#EFE9DE] border border-[#E3DBD0] p-4 flex items-start gap-2.5 text-xs text-[#5F5950]">
                    <Lock className="w-4 h-4 text-[#2F4F2F] shrink-0 mt-0.5" />
                    <span>
                      {isEn
                        ? 'Privacy guarantee: only sanitized textile summaries and dimensions are retained in this project. Zero original garment photographs are stored.'
                        : 'Garantia de privacidade: apenas os resumos têxteis e dimensões são guardados neste projeto. Zero fotografias originais da roupa ficam armazenadas.'}
                    </span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-5">
                    {activeProject.sourceMaterials.map((mat) => (
                      <article
                        key={mat.id}
                        className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5 space-y-3"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="w-9 h-9 rounded-lg border border-[#E3DBD0] shrink-0"
                            style={{ backgroundColor: mat.mainColorHex }}
                          />
                          <div>
                            <h3 className="font-editorial text-xl text-[#1D1C19]">{mat.name}</h3>
                            <p className="text-xs text-[#5F5950]">
                              {t.categories[mat.category]} · {mat.commercialSize} · {t.fabrics[mat.fabricType]} ·{' '}
                              {t.conditions[mat.condition]}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs rounded-xl bg-[#F7F3EC] border border-[#E3DBD0] p-3">
                          <div>
                            <span className="text-[#5F5950] block">
                              {isEn ? 'Usable Fabric' : 'Tecido Útil'}
                            </span>
                            <span className="font-mono text-[#1D1C19] font-medium">
                              {mat.recoveryRange
                                ? `${cm2ToM2(mat.recoveryRange.usableMinCm2).toFixed(2)}–${cm2ToM2(
                                    mat.recoveryRange.usableMaxCm2,
                                  ).toFixed(2)} m²`
                                : `${cm2ToM2(mat.usableCuttingAreaCm2).toFixed(2)} m²`}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5F5950] block">
                              {isEn ? 'Provenance' : 'Origem dos Dados'}
                            </span>
                            <span className="font-mono text-[#7A6347]">
                              {t.provenance[mat.provenance]}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs space-y-1">
                          <p className="font-medium text-[#1D1C19]">
                            {isEn ? 'Recovered Panels' : 'Painéis Recuperados'} ({mat.recoveredPanels.length})
                          </p>
                          <ul className="divide-y divide-[#EFE9DE]">
                            {mat.recoveredPanels.map((panel) => (
                              <li key={panel.id} className="py-1.5 flex justify-between gap-2 text-[#5F5950]">
                                <span className="truncate">{panel.name}</span>
                                <span className="font-mono text-[#1D1C19] shrink-0">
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
                    <div className="rounded-xl bg-[#EFE9DE] border border-[#E3DBD0] p-4 flex items-start gap-2.5 text-[#5F5950]">
                      <AlertTriangle className="w-4 h-4 text-[#7F6B4E] shrink-0 mt-0.5" />
                      <span>
                        {realPartners.length > 0
                          ? isEn
                            ? `${realPartners.length} verified partner atelier(s) registered in Firestore.`
                            : `${realPartners.length} ateliê(s) parceiro(s) real(is) registado(s) no Firestore.`
                          : t.atelier.unconfiguredPartnersNotice}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#FDFBF7] border border-[#E3DBD0] p-4 flex items-start gap-2.5 text-[#5F5950]">
                      <ShieldCheck className="w-4 h-4 text-[#2F5A3B] shrink-0 mt-0.5" />
                      <span>{t.atelier.paymentNotice}</span>
                    </div>
                  </div>

                  {paymentSummary && (
                    <div
                      role="status"
                      className="rounded-2xl border border-[#3A4222]/35 bg-[#FDFBF7] p-5 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-[11px] font-mono uppercase tracking-wider text-[#7F6B4E]">
                            {isEn ? 'Payment Summary — Amount Due' : 'Resumo de Pagamento — Valor a Pagar'}
                          </p>
                          <h4 className="font-editorial text-xl text-[#1D1C19]">
                            {paymentSummary.title} · {paymentSummary.atelierName}
                          </h4>
                        </div>
                        <div className="text-right">
                          <span className="block text-[11px] text-[#5F5950]">
                            {isEn ? 'Total amount due' : 'Valor total a pagar'}
                          </span>
                          <span className="font-mono text-2xl font-semibold text-[#3A4222] tabular-nums">
                            {formatEur(paymentSummary.amountEur, language)}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-[#5F5950] leading-relaxed bg-[#F7F3EC] border border-[#E3DBD0] rounded-xl p-3">
                        {paymentSummary.note}
                      </p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setPaymentSummary(null)}
                          className="px-3.5 py-1.5 rounded-lg border border-[#D8CFC2] bg-white text-xs text-[#5F5950] hover:text-[#1D1C19] cursor-pointer"
                        >
                          {t.common.close}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Tailoring Notes */}
                  <div className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5 space-y-3">
                    <label htmlFor="workspace-atelier-notes" className="block text-xs font-medium text-[#1D1C19]">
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
                      className="w-full rounded-lg border border-[#DDD4C6] bg-white px-3.5 py-2.5 text-xs text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                    />
                  </div>

                  {/* Ateliers Directory */}
                  <div className="grid md:grid-cols-2 gap-5">
                    {partnerAteliers.map((atelier) => (
                      <article
                        key={atelier.id}
                        className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-[#5F5950]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#3A4222]" />
                              {atelier.city}
                            </span>
                            <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-[#EFE9DE] text-[#7A6347] border border-[#E3DBD0]">
                              {atelier.isDemoExample || !platformConfig.partnerNetworkConfigured
                                ? isEn
                                  ? 'DEMO EXAMPLE'
                                  : 'EXEMPLO DEMO'
                                : isEn
                                  ? 'VERIFIED PARTNER'
                                  : 'PARCEIRO VERIFICADO'}
                            </span>
                          </div>
                          <h3 className="font-editorial text-2xl text-[#1D1C19]">{atelier.name}</h3>
                          <p className="text-xs text-[#5F5950] leading-relaxed">
                            {isEn ? atelier.bioEn : atelier.bioPt}
                          </p>
                          <p className="text-[11px] text-[#7A6347]">{atelier.specialties.join(' · ')}</p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-[#E3DBD0]">
                          <div className="flex justify-between text-xs font-mono tabular-nums">
                            <span className="text-[#5F5950]">€{atelier.hourlyRateEur.toFixed(2)}/h</span>
                            <span className="text-[#1D1C19]">
                              ~{atelier.leadTimeDays} {isEn ? 'days' : 'dias'}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={submittingAtelierId === atelier.id}
                            onClick={() => void handleRequestQuote(atelier.id)}
                            className="w-full py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors cursor-pointer"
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
                    <h3 className="font-editorial text-xl text-[#1D1C19]">
                      {t.atelier.quotationsTitle} ({projectQuotations.length})
                    </h3>
                    {projectQuotations.length === 0 ? (
                      <p className="text-xs text-[#5F5950] rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5">
                        {isEn
                          ? 'No quotation requests for this project yet.'
                          : 'Ainda não existem pedidos de orçamento para este projeto.'}
                      </p>
                    ) : (
                      <div className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#E3DBD0] text-[#5F5950]">
                              <th className="py-3 px-4 font-medium">Ateliê</th>
                              <th className="py-3 px-3 font-medium text-right">
                                {isEn ? 'Estimated / Amount Due' : 'Valor Estimado / Proposto'}
                              </th>
                              <th className="py-3 px-3 font-medium">{isEn ? 'Status' : 'Estado'}</th>
                              <th className="py-3 px-4 font-medium text-right">{isEn ? 'Action' : 'Ação'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFE9DE]">
                            {projectQuotations.map((q) => (
                              <tr key={q.id}>
                                <td className="py-3 px-4 font-medium text-[#1D1C19]">
                                  {q.atelierName}
                                  {q.isDemoSimulation && (
                                    <span className="ml-2 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFE9DE] text-[#7A6347]">
                                      {isEn ? 'SIMULATION' : 'SIMULAÇÃO'}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono text-right text-[#1D1C19] tabular-nums">
                                  {q.quotedTotalEur !== null
                                    ? formatEur(q.quotedTotalEur, language)
                                    : `~${formatEur(q.estimatedTotalEur, language)}`}
                                </td>
                                <td className="py-3 px-3 font-mono text-[#7A6347]">{q.status}</td>
                                <td className="py-3 px-4 text-right">
                                  {q.status === 'approved' ? (
                                    <span className="text-[#2F5A3B] inline-flex items-center gap-1 font-medium">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {isEn ? 'Approved' : 'Aprovado'}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void approveQuotation(q.id)}
                                      className="px-3.5 py-1.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs hover:bg-[#2E351A] transition-colors cursor-pointer"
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

                  {/* Project Orders & Transparent Amount Due */}
                  {projectOrders.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-editorial text-xl text-[#1D1C19]">
                        {t.atelier.ordersTitle} ({projectOrders.length})
                      </h3>
                      {projectOrders.map((ord) => {
                        const currentIdx = ORDER_STEPS.indexOf(ord.productionStatus);
                        const formattedTotal = formatEur(ord.totalPriceEur, language);
                        return (
                          <article
                            key={ord.id}
                            className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-5 space-y-5"
                          >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                              <div className="space-y-1">
                                <p className="font-mono text-xs text-[#7F6B4E]">
                                  {ord.id} · {ord.atelierName}
                                </p>
                                <p className="text-xs text-[#5F5950]">
                                  {isEn
                                    ? PAYMENT_STATUS_LABELS[ord.paymentStatus].en
                                    : PAYMENT_STATUS_LABELS[ord.paymentStatus].pt}
                                </p>
                              </div>

                              {/* Editorial Amount Due Box */}
                              <div className="rounded-xl bg-[#F7F3EC] border border-[#3A4222]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
                                <div>
                                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7F6B4E]">
                                    {isEn ? 'Amount Due (VAT incl.)' : 'Valor a Pagar (IVA incl.)'}
                                  </span>
                                  <span className="font-mono text-xl font-semibold text-[#1D1C19] tabular-nums">
                                    {formattedTotal}
                                  </span>
                                </div>
                                {ord.paymentStatus !== 'paid' && (
                                  <button
                                    type="button"
                                    disabled={checkoutBusyId === ord.id}
                                    onClick={() => void handleStartOrderCheckout(ord)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>
                                      {checkoutBusyId === ord.id
                                        ? t.common.loading
                                        : isEn
                                          ? `Pay ${formattedTotal}`
                                          : `Pagar ${formattedTotal}`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                              {ORDER_STEPS.map((step, idx) => (
                                <div key={step} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      idx <= currentIdx ? 'bg-[#3A4222]' : 'bg-[#E3DBD0]'
                                    }`}
                                  />
                                  <p className="text-[10px] truncate text-[#5F5950]">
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
      <div className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-10 text-center space-y-2.5">
        <Briefcase className="w-6 h-6 text-[#7F6B4E] mx-auto" />
        <p className="text-sm text-[#9E2A2B]">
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
      <div className="pb-6 border-b border-[#E3DBD0] space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
          {t.nav.partner}
        </h1>
        <p className="text-sm text-[#5F5950] max-w-2xl">
          {isEn
            ? 'Manage your real atelier profile, submit binding quotations, issue auditable technical sign-offs, and update production milestones.'
            : 'Gira o perfil real do ateliê, envie orçamentos vinculativos, emita validações técnicas auditáveis e atualize etapas de confeção.'}
        </p>
      </div>

      {portalError && (
        <div className="rounded-xl border border-[#ECCACA] bg-[#FDF3F2] p-4 text-xs text-[#9E2A2B]">
          {portalError}
        </div>
      )}

      {/* Partner Profile Editor */}
      <form onSubmit={handleSavePartner} className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#1D1C19]">
          {isEn ? 'Atelier Profile' : 'Perfil do Ateliê Parceiro'}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label htmlFor="partner-name" className="block text-[#5F5950] mb-1">
              {isEn ? 'Atelier Name' : 'Nome do Ateliê'}
            </label>
            <input
              id="partner-name"
              type="text"
              required
              value={partnerForm.name}
              onChange={(e) => setPartnerForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={isEn ? 'e.g. Atelier Chiado' : 'ex.: Atelier Chiado'}
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="partner-city" className="block text-[#5F5950] mb-1">
              {isEn ? 'City' : 'Cidade'}
            </label>
            <input
              id="partner-city"
              type="text"
              value={partnerForm.city}
              onChange={(e) => setPartnerForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="partner-rate" className="block text-[#5F5950] mb-1">
              {isEn ? 'Hourly Rate (€/h)' : 'Taxa Horária (€/h)'}
            </label>
            <input
              id="partner-rate"
              type="number"
              min={10}
              step="0.5"
              value={partnerForm.hourlyRateEur}
              onChange={(e) =>
                setPartnerForm((p) => ({ ...p, hourlyRateEur: Number(e.target.value) || 25 }))
              }
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="partner-lead" className="block text-[#5F5950] mb-1">
              {isEn ? 'Lead Time (days)' : 'Prazo Médio (dias)'}
            </label>
            <input
              id="partner-lead"
              type="number"
              min={1}
              value={partnerForm.leadTimeDays}
              onChange={(e) =>
                setPartnerForm((p) => ({ ...p, leadTimeDays: Number(e.target.value) || 14 }))
              }
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label htmlFor="partner-specialties" className="block text-[#5F5950] mb-1">
              {isEn ? 'Specialties (comma-separated)' : 'Especialidades (separadas por vírgula)'}
            </label>
            <input
              id="partner-specialties"
              type="text"
              value={specialtiesText}
              onChange={(e) => setSpecialtiesText(e.target.value)}
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="partner-bio" className="block text-[#5F5950] mb-1">
              {isEn ? 'Atelier Bio (PT)' : 'Descrição do Ateliê (PT)'}
            </label>
            <input
              id="partner-bio"
              type="text"
              value={partnerForm.bioPt}
              onChange={(e) => setPartnerForm((p) => ({ ...p, bioPt: e.target.value }))}
              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-2 text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
        >
          {isEn ? 'Save Real Atelier Profile' : 'Guardar Perfil Real de Ateliê'}
        </button>
      </form>

      {/* Technical Review & Professional Sign-Off Queue */}
      <section className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#1D1C19]">
          {isEn ? 'Project Technical Reviews' : 'Revisão Técnica de Projetos'} ({projects.length})
        </h2>
        {projects.length === 0 ? (
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'No saved projects awaiting review.' : 'Sem projetos guardados a aguardar revisão.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EFE9DE]">
            {projects.map((proj) => (
              <div key={proj.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#1D1C19]">{proj.title}</p>
                  <p className="text-[#5F5950]">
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
                  <span className="text-[#2F5A3B] inline-flex items-center gap-1 font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    {isEn ? 'Signed Off' : 'Validado'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={approvingProjectId === proj.id}
                    onClick={() => void handleApproveProject(proj)}
                    className="px-3.5 py-2 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] disabled:opacity-50 transition-colors cursor-pointer"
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
      <section className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-6 space-y-4">
        <h2 className="font-editorial text-2xl text-[#1D1C19]">
          {isEn ? 'Quotation Requests' : 'Pedidos de Orçamento Recebidos'} ({quotations.length})
        </h2>
        {quotations.length === 0 ? (
          <p className="text-xs text-[#5F5950]">
            {isEn ? 'No quotation requests yet.' : 'Ainda não existem pedidos de orçamento.'}
          </p>
        ) : (
          <div className="space-y-3">
            {quotations.map((q) => (
              <div key={q.id} className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-[#1D1C19]">
                    {q.projectTitle} — {q.atelierName}
                  </span>
                  <span className="font-mono text-[#7F6B4E]">
                    {q.status} · {formatEur(q.quotedTotalEur ?? q.estimatedTotalEur, language)}
                  </span>
                </div>
                <div className="grid sm:grid-cols-4 gap-2">
                  <input
                    type="number"
                    step="1"
                    placeholder={formatEur(q.estimatedTotalEur, language)}
                    value={quoteAmounts[q.id] ?? ''}
                    onChange={(e) => setQuoteAmounts((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder={`${q.leadTimeDays}d`}
                    value={quoteDays[q.id] ?? ''}
                    onChange={(e) => setQuoteDays((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder={isEn ? 'Quote notes...' : 'Notas do orçamento...'}
                    value={quoteNotesMap[q.id] ?? q.notes}
                    onChange={(e) => setQuoteNotesMap((m) => ({ ...m, [q.id]: e.target.value }))}
                    className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-[#1D1C19] focus:border-[#3A4222] focus:outline-none"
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
                    className="px-3 py-1.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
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
        <section className="rounded-2xl bg-[#FDFBF7] border border-[#E3DBD0] p-6 space-y-4">
          <h2 className="font-editorial text-2xl text-[#1D1C19]">
            {isEn ? 'Production Orders' : 'Encomendas em Produção'} ({orders.length})
          </h2>
          <div className="space-y-3">
            {orders.map((ord) => {
              const currentIdx = ORDER_STEPS.indexOf(ord.productionStatus);
              const nextStep = ORDER_STEPS[currentIdx + 1];
              return (
                <div
                  key={ord.id}
                  className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#1D1C19]">{ord.projectTitle}</p>
                    <p className="text-[#5F5950]">
                      {ord.id} · {formatEur(ord.totalPriceEur, language)} ·{' '}
                      {isEn
                        ? ORDER_STEP_LABELS[ord.productionStatus].en
                        : ORDER_STEP_LABELS[ord.productionStatus].pt}
                    </p>
                  </div>
                  {nextStep && (
                    <button
                      type="button"
                      onClick={() => void advanceOrderStatus(ord.id, nextStep)}
                      className="px-3.5 py-2 rounded-lg border border-[#3A4222] bg-white text-[#3A4222] font-medium hover:bg-[#E9ECE0] transition-colors cursor-pointer"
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
