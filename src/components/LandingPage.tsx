import React from 'react';
import {
  ArrowRight,
  Layers,
  Lock,
  Scissors,
  Shirt,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_ASSETS } from '../data/seedStudio';
import { OliveSprigMark } from './BrandMark';
import { StudioImage } from './GarmentIllustration';
import type { AuthViewMode } from './AuthPage';

interface LandingPageProps {
  onOpenAuth: (mode?: AuthViewMode) => void;
  onOpenPrivacy: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth, onOpenPrivacy }) => {
  const { t, language, setLanguage, enterDemoMode } = useStudio();
  const isEn = language === 'en';

  const threeSteps = isEn
    ? [
        {
          num: '1.',
          title: 'Upload your garments',
          desc: 'Add temporary photos of clothes you want to reuse and review each recoverable fabric panel.',
          icon: Shirt,
        },
        {
          num: '2.',
          title: 'Define your idea',
          desc: 'Choose the new garment type, EU size, silhouette, and aesthetic — or let the atelier guide you.',
          icon: Scissors,
        },
        {
          num: '3.',
          title: 'Receive 3 proposals',
          desc: 'Explore three original designs checked against your real recovered fabric panels before cutting.',
          icon: Layers,
        },
      ]
    : [
        {
          num: '1.',
          title: 'Envie as suas peças',
          desc: 'Carregue fotografias temporárias das roupas que quer reutilizar e avalie cada painel de tecido.',
          icon: Shirt,
        },
        {
          num: '2.',
          title: 'Defina a sua ideia',
          desc: 'Escolha o tipo de peça, o tamanho EU, o corte e o estilo ou peça sugestões ao nosso motor.',
          icon: Scissors,
        },
        {
          num: '3.',
          title: 'Receba 3 propostas',
          desc: 'Descubra três designs únicos, viáveis e pensados para o material real que tem disponível.',
          icon: Layers,
        },
      ];

  const editorialHighlights = isEn
    ? [
        {
          num: '01.',
          title: 'Panel-by-panel fabric recovery',
          desc: 'Every garment is evaluated component by component — separating usable structural panels, partial areas around localized wear, detail trims, and unusable zones.',
        },
        {
          num: '02.',
          title: 'Feasibility leads the design',
          desc: 'Instead of unbuildable fantasy renders, our internal fashion-engineering engine verifies 2D panel geometry and grain lines before recommending a silhouette.',
        },
        {
          num: '03.',
          title: 'From studio to DIY or local atelier',
          desc: 'Open any saved project to access 2D cutting layouts, material breakdowns, transparent DIY vs. tailoring estimates, and exportable technical dossiers.',
        },
      ]
    : [
        {
          num: '01.',
          title: 'Recuperação real painel a painel',
          desc: 'Cada peça é avaliada componente a componente — distinguindo painéis estruturais aproveitáveis, zonas parciais com dano localizado, detalhes e partes inutilizáveis.',
        },
        {
          num: '02.',
          title: 'A viabilidade orienta o design',
          desc: 'Em vez de propostas irrealistas, o nosso motor interno de design verifica a geometria 2D e o sentido do fio antes de propor ou adaptar a silhueta.',
        },
        {
          num: '03.',
          title: 'Pronto para confeção própria ou ateliê',
          desc: 'Cada projeto guardado reúne plano de corte 2D, lista de materiais, estimativa transparente DIY ou ateliê e dossier técnico exportável.',
        },
      ];

  return (
    <div className="min-h-screen bg-[#F7F3EC] text-[#1D1C19]">
      {/* Strict 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F7F3EC]/92 backdrop-blur-md border-b border-[#E3DBD0]/80">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-18 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-editorial text-xl tracking-[0.2em] text-[#1D1C19] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav
            aria-label={isEn ? 'Primary navigation' : 'Navegação principal'}
            className="hidden md:flex items-center gap-8 text-sm text-[#5F5950]"
          >
            <a
              href="#atelier"
              className="hover:text-[#1D1C19] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'The Atelier' : 'O Atelier'}
            </a>
            <a
              href="#como-funciona"
              className="hover:text-[#1D1C19] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'How it works' : 'Como funciona'}
            </a>
            <a
              href="#exemplo"
              className="hover:text-[#1D1C19] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Craft & Example' : 'Transformação'}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Language selector' : 'Seletor de idioma'}
              className="hidden sm:inline-flex items-center rounded-md border border-[#E3DBD0] bg-[#FDFBF7] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setLanguage('pt-PT')}
                className={`px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'pt-PT'
                    ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                    : 'text-[#5F5950] hover:text-[#1D1C19]'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#3A4222] text-[#FAF7F2] font-medium'
                    : 'text-[#5F5950] hover:text-[#1D1C19]'
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#2E351A]/35 bg-[#FDFBF7] hover:bg-[#EFE9DE] text-[#1D1C19] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isEn ? 'Sign in' : 'Iniciar sessão'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Editorial Hero Band (Reference 1) */}
        <section className="relative overflow-hidden border-b border-[#E3DBD0]/80">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-6 relative z-10">
                <div className="space-y-3">
                  <p className="text-[11px] tracking-[0.2em] uppercase text-[#6B7349]">
                    {isEn
                      ? 'Circular fashion · Recreation · One-of-a-kind pieces'
                      : 'Moda circular · Recriação · Peças únicas'}
                  </p>
                  <div className="w-10 h-px bg-[#7F6B4E]/50" />
                </div>

                <h1 className="font-editorial text-5xl sm:text-6xl lg:text-[4.25rem] leading-[1.03] font-normal text-[#1D1C19]">
                  Atelier Reverie
                  <span className="block italic text-[#3A4222] mt-1">
                    {isEn ? 'Give new life to your clothes' : 'Dê uma nova vida às suas roupas'}
                  </span>
                </h1>

                <p className="text-base text-[#524D45] leading-relaxed max-w-lg">
                  {isEn
                    ? 'Transform garments you already own into personalized new creations, supported by an intelligent system for fashion design, pattern-making, and honest textile recovery.'
                    : 'Transforme peças que já tem em novas criações personalizadas, com o apoio de um sistema inteligente de design, modelagem e aproveitamento real de materiais.'}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-3 px-7 py-3.5 rounded-lg bg-[#3A4222] hover:bg-[#2E351A] text-[#FAF7F2] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{isEn ? 'Start creating' : 'Começar'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={enterDemoMode}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[#C9BFAF] bg-[#FDFBF7] hover:bg-[#EFE9DE] text-[#1D1C19] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{isEn ? 'Explore demo' : 'Explorar demonstração'}</span>
                  </button>
                </div>

                <p className="text-xs text-[#6F685D] pt-2">
                  {isEn
                    ? 'Already have an account? '
                    : 'Já tem conta? '}
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    className="text-[#3A4222] font-medium underline underline-offset-4 hover:text-[#1D1C19] cursor-pointer"
                  >
                    {isEn ? 'Sign in here' : 'Entrar no Atelier'}
                  </button>
                </p>
              </div>

              {/* Right Editorial Fashion & Atelier Portrait */}
              <div className="lg:col-span-6">
                <div className="relative rounded-2xl overflow-hidden border border-[#E3DBD0] bg-[#EFE9DE] aspect-[16/11] lg:aspect-[4/3]">
                  <StudioImage
                    src={STUDIO_ASSETS.editorialHeroCircular}
                    alt={
                      isEn
                        ? 'Woman wearing a reconstructed patchwork denim and linen jacket in the Atelier Reverie studio'
                        : 'Mulher com casaco reconstruído de ganga e linho no atelier Atelier Reverie'
                    }
                    className="w-full h-full object-cover object-right"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#F7F3EC]/70 to-transparent hidden lg:block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — Clean 3-Step Visual Band (Reference 1 Bottom) */}
        <section id="como-funciona" className="bg-[#FDFBF7] border-b border-[#E3DBD0]/80 py-18 lg:py-22">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 space-y-14">
            <div className="text-center space-y-2.5 max-w-2xl mx-auto">
              <h2 className="font-editorial text-4xl sm:text-5xl text-[#1D1C19] font-normal">
                {isEn ? 'How does it work?' : 'Como funciona?'}
              </h2>
              <p className="text-sm sm:text-base text-[#5F5950]">
                {isEn
                  ? 'In three simple steps, create a new garment from the clothes you already own.'
                  : 'Em três passos simples, cria uma nova peça a partir da roupa que já tem.'}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 lg:gap-10 items-start relative">
              {threeSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div key={step.num} className="relative text-center px-2 space-y-4">
                    <div className="w-16 h-16 rounded-full bg-[#ECEFE3] border border-[#DCE2CE] mx-auto flex items-center justify-center text-[#3A4222]">
                      <Icon className="w-6 h-6 stroke-[1.5]" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-editorial text-2xl sm:text-[1.65rem] text-[#1D1C19] font-normal">
                        {step.num} {step.title}
                      </h3>
                      <p className="text-sm text-[#5F5950] leading-relaxed max-w-xs mx-auto">
                        {step.desc}
                      </p>
                    </div>
                    {idx < threeSteps.length - 1 && (
                      <ArrowRight
                        aria-hidden="true"
                        className="hidden md:block w-5 h-5 text-[#A79E90] absolute -right-5 top-6"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* The Atelier — Philosophy, Material Integrity & Privacy */}
        <section id="atelier" className="py-18 lg:py-24 bg-[#F7F3EC] border-b border-[#E3DBD0]/80">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#E3DBD0] bg-[#EFE9DE] aspect-[4/3]">
                <StudioImage
                  src={STUDIO_ASSETS.editorialProcessFabric}
                  alt={
                    isEn
                      ? 'Natural linen, indigo denim, and olive wool textile swatches with tailor chalk'
                      : 'Amostras de linho natural, ganga índigo e lã verde-azeitona com giz de alfaiate'
                  }
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-3">
                <OliveSprigMark className="w-10 h-6 text-[#6B7349]" />
                <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[2.65rem] leading-tight text-[#1D1C19] font-normal">
                  {isEn
                    ? 'Designed with the calm discipline of an independent atelier.'
                    : 'Pensado com o rigor sereno de um atelier independente.'}
                </h2>
                <p className="text-sm sm:text-base text-[#5F5950] leading-relaxed max-w-2xl">
                  {isEn
                    ? 'Most unworn garments still hold generous, structurally sound fabric. Atelier Reverie bridges creativity and real pattern geometry without outsourcing your photos or inventing impossible cuts.'
                    : 'Grande parte da roupa esquecida ainda guarda tecidos íntegros e nobres. O Atelier Reverie une criatividade e geometria real de moldes sem guardar as suas fotografias originais nem prometer cortes impossíveis.'}
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-6 pt-2">
                {editorialHighlights.map((item) => (
                  <div key={item.num} className="border-t border-[#D8CFC2] pt-4 space-y-2">
                    <span className="font-mono text-xs text-[#6B7349]">{item.num}</span>
                    <h3 className="font-editorial text-xl text-[#1D1C19] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#5F5950] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Illustrative Transformation & Privacy Promise */}
        <section id="exemplo" className="bg-[#FDFBF7] py-18 lg:py-22 border-b border-[#E3DBD0]/80">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2.5">
                <p className="text-xs text-[#6B7349]">
                  {isEn
                    ? 'Illustrative atelier study · Material recovery to new garment'
                    : 'Estudo ilustrativo de atelier · Da roupa original à nova criação'}
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl text-[#1D1C19] font-normal">
                  {isEn
                    ? 'Four forgotten garments, one sculpted evening silhouette.'
                    : 'Quatro peças esquecidas, uma nova silhueta de atelier.'}
                </h2>
                <p className="text-sm text-[#5F5950] leading-relaxed max-w-xl">
                  {isEn
                    ? 'Indigo denim legs, a pleated wool skirt, cotton poplin panels, and ribbed knit trims are mapped component by component so you see usable areas, cutting plans, and indicative costs before touching scissors.'
                    : 'Pernas de ganga índigo, painéis de lã plissada, popelina de algodão e acabamentos de malha são mapeados componente a componente para ver áreas úteis, plano de corte e custos indicativos antes de cortar.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  {
                    img: STUDIO_ASSETS.denimJeans,
                    label: isEn ? 'Indigo Jeans' : 'Ganga Índigo',
                    meta: isEn ? '7 panels' : '7 painéis',
                  },
                  {
                    img: STUDIO_ASSETS.blackSkirt,
                    label: isEn ? 'Wool Skirt' : 'Saia de Lã',
                    meta: isEn ? '3 panels' : '3 painéis',
                  },
                  {
                    img: STUDIO_ASSETS.whiteShirt,
                    label: isEn ? 'Cotton Shirt' : 'Camisa Algodão',
                    meta: isEn ? '7 panels' : '7 painéis',
                  },
                  {
                    img: STUDIO_ASSETS.redSweater,
                    label: isEn ? 'Merino Knit' : 'Malha Merino',
                    meta: isEn ? 'Details' : 'Detalhes',
                  },
                ].map((item) => (
                  <div key={item.label} className="space-y-2">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E3DBD0] bg-[#EFE9DE]">
                      <StudioImage
                        src={item.img}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#1D1C19]">{item.label}</p>
                      <p className="text-[11px] text-[#7F776B]">{item.meta}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#E3DBD0] bg-[#F7F3EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5F5950]">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#2F5A3B] shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Privacy by design: uploaded source photographs remain temporary in browser memory and are never stored permanently.'
                      : 'Privacidade por conceção: as fotografias carregadas permanecem temporárias no navegador e nunca ficam armazenadas permanentemente.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="text-[#3A4222] font-medium underline underline-offset-4 shrink-0 cursor-pointer"
                >
                  {t.landing.gdprLink}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#E3DBD0] bg-[#F7F3EC]">
                <div className="aspect-[4/5] overflow-hidden bg-[#EFE9DE]">
                  <StudioImage
                    src={STUDIO_ASSETS.rockEveningDress}
                    alt={
                      isEn
                        ? 'Illustrative reconstructed evening dress'
                        : 'Exemplo ilustrativo de vestido reconstruído'
                    }
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <p className="text-xs text-[#6B7349]">
                    {isEn ? 'Illustrative study · Indicative estimates' : 'Exemplo ilustrativo · Estimativas indicativas'}
                  </p>
                  <h3 className="font-editorial text-2xl text-[#1D1C19] font-normal">
                    {isEn ? 'Nocturne Reconstructed Dress' : 'Vestido Reconstruído Nocturne'}
                  </h3>
                  <p className="text-xs text-[#5F5950] font-mono tabular-nums">
                    {isEn ? 'Recovered cloth €0 · DIY ~€22 · Atelier ~€183' : 'Tecido recuperado €0 · DIY ~€22 · Ateliê ~€183'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Deep Olive Editorial Closing Band */}
        <section className="bg-[#292F17] text-[#FAF7F2] py-16">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="space-y-2.5 max-w-xl">
              <p className="inline-flex items-center gap-2 text-xs text-[#C9C1AD]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? 'Atelier Reverie · Circular Design & Pattern Feasibility'
                    : 'Atelier Reverie · Design Circular e Viabilidade de Moldes'}
                </span>
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#FAF7F2]">
                {isEn
                  ? 'Ready to give your clothes a second life?'
                  : 'Pronta para dar uma segunda vida às suas roupas?'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#FAF7F2] text-[#292F17] hover:bg-[#EFE9DE] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{isEn ? 'Create account' : 'Criar conta'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-6 py-3.5 rounded-lg border border-[#FAF7F2]/35 text-[#FAF7F2] hover:bg-[#FAF7F2]/10 text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                {isEn ? 'Sign in' : 'Iniciar sessão'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#F7F3EC] border-t border-[#E3DBD0] py-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5F5950]">
          <p>{t.landing.footerNote}</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-[#1D1C19] underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              {t.landing.gdprLink}
            </button>
            <button
              type="button"
              onClick={() => setLanguage(language === 'pt-PT' ? 'en' : 'pt-PT')}
              className="hover:text-[#1D1C19] transition-colors cursor-pointer"
            >
              {language === 'pt-PT' ? 'Switch to English' : 'Mudar para Português (PT)'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
