import React from 'react';
import { ArrowRight, CheckCircle2, Cpu, Leaf, Lock, Scissors, Sparkles } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_ASSETS } from '../data/seedStudio';
import { StudioImage } from './GarmentIllustration';

interface LandingPageProps {
  onOpenAuth: () => void;
  onOpenPrivacy: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth, onOpenPrivacy }) => {
  const { t, language, setLanguage, enterDemoMode } = useStudio();
  const isEn = language === 'en';

  const sourceShowcase = [
    {
      img: STUDIO_ASSETS.denimJeans,
      title: isEn ? 'Indigo Raw Denim Jeans' : 'Calças de Ganga Índigo',
      meta: isEn ? '7 panels · ~0.78 m² usable' : '7 painéis · ~0,78 m² útil',
    },
    {
      img: STUDIO_ASSETS.blackSkirt,
      title: isEn ? 'Pleated Black Wool Skirt' : 'Saia Midi Plissada Preta',
      meta: isEn ? '3 panels · ~0.69 m² usable' : '3 painéis · ~0,69 m² útil',
    },
    {
      img: STUDIO_ASSETS.whiteShirt,
      title: isEn ? 'White Cotton Poplin Shirt' : 'Camisa Branca de Algodão',
      meta: isEn ? '7 panels · ~0.72 m² usable' : '7 painéis · ~0,72 m² útil',
    },
    {
      img: STUDIO_ASSETS.redSweater,
      title: isEn ? 'Crimson Merino Knit Sweater' : 'Camisola Vermelha Merino',
      meta: isEn ? '5 panels · Ribbed trims' : '5 painéis · Acabamentos',
    },
  ];

  const proprietaryCapabilities = isEn
    ? [
        {
          code: '01',
          title: 'Visual & Textile Analysis',
          desc: 'Samples dominant color tones and surface contrast directly in your browser without inventing fiber percentages, GSM, or unmeasured centimeters.',
        },
        {
          code: '02',
          title: 'EU Sizing & Panel Recovery',
          desc: 'Separates source commercial sizes from target garment sizing, computing honest usable fabric ranges and category-specific panel geometry.',
        },
        {
          code: '03',
          title: 'Feasibility-Controlled Fashion Design',
          desc: 'Material feasibility governs proposals before styling: if two T-shirts cannot form a full dress, the engine adapts silhouettes or specifies extra fabric transparently.',
        },
        {
          code: '04',
          title: '2D Pattern Layout & Honest Visuals',
          desc: 'Runs rectangular preliminary 2D nesting with curved-edge allowances and renders procedural studio previews with zero external AI dependencies.',
        },
      ]
    : [
        {
          code: '01',
          title: 'Análise Visual e Têxtil Interna',
          desc: 'Extrai tonalidades dominantes e contraste visual localmente no navegador sem fabricar percentagens de fibra, gramagem (GSM) ou centímetros não medidos.',
        },
        {
          code: '02',
          title: 'Tamanhos EU e Recuperação por Painéis',
          desc: 'Separa totalmente os tamanhos das peças de origem do tamanho da nova peça alvo, calculando intervalos realistas de tecido útil por categoria.',
        },
        {
          code: '03',
          title: 'Design Controlado pela Viabilidade Têxtil',
          desc: 'A viabilidade comanda o design: se duas T-shirts não chegarem para um vestido comprido, o motor adapta a silhueta ou indica o tecido adicional exato.',
        },
        {
          code: '04',
          title: 'Plano de Corte 2D e Transparência Visual',
          desc: 'Executa encaixe 2D preliminar com margens para curvas e apresenta pré-visualizações procedimentais honestas, sem dependência de IA externa.',
        },
      ];

  const circularBenefits = isEn
    ? [
        {
          title: 'Extend Garment Lifecycles',
          desc: 'Recover structured denim legs, shirt yokes, and wool panels that still hold years of wear even when the original silhouette is outgrown or damaged.',
        },
        {
          title: 'Zero Material Illusion',
          desc: 'Avoid wasted cutting hours by verifying panel geometry, grain direction, and supplementary fabric requirements before touching scissors.',
        },
        {
          title: 'DIY or Local Atelier Ready',
          desc: 'Compare transparent DIY estimates with indicative tailoring costs and export structured technical dossiers for local dressmakers.',
        },
      ]
    : [
        {
          title: 'Prolongar a Vida Útil das Fibras',
          desc: 'Recupere pernas de ganga, costas de camisas e painéis de lã em bom estado mesmo quando a peça original já não serve ou tem desgaste localizado.',
        },
        {
          title: 'Zero Ilusão de Material',
          desc: 'Evite cortes inviáveis verificando previamente painéis úteis, direção do fio e necessidade real de tecido complementar antes de cortar.',
        },
        {
          title: 'Pronto para DIY ou Ateliê Local',
          desc: 'Compare estimativas transparentes entre confeção própria e ateliê profissional e exporte dossiers técnicos estruturados para costureiras locais.',
        },
      ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141413]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E5DFD5]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-editorial text-xl tracking-[0.16em] text-[#141413] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm text-[#5C564F]"
          >
            <a
              href="#waste"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Textile Waste' : 'Desperdício Têxtil'}
            </a>
            <a
              href="#intelligence"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Proprietary AI' : 'Inteligência Própria'}
            </a>
            <a
              href="#process"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {t.landing.navProcess}
            </a>
            <a
              href="#transformation"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {t.landing.navAtelier}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Language selector' : 'Seletor de idioma'}
              className="flex items-center border border-[#E5DFD5] bg-white p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setLanguage('pt-PT')}
                className={`px-2 py-1 transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'pt-PT'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#5C564F] hover:text-[#141413]'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#141413] text-[#FAF8F5] font-medium'
                    : 'text-[#5C564F] hover:text-[#141413]'
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 bg-[#141413] text-[#FAF8F5] text-xs font-medium tracking-wide hover:bg-[#2B2A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEn ? 'Sign In / Register' : 'Entrar / Registar'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Editorial Split Hero */}
        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-12 pb-20 lg:pt-16 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <p className="text-xs tracking-wide text-[#8C7355]">{t.landing.heroKicker}</p>
                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.06] text-[#141413] font-normal">
                  {t.landing.heroTitle}
                </h1>
                <p className="text-base text-[#5C564F] leading-relaxed max-w-xl">
                  {isEn
                    ? 'Atelier Reverie is a self-contained circular fashion platform. Upload temporary photos of unworn garments, estimate recoverable textile panels, and receive 3 distinct, feasibility-checked design proposals created by Atelier Reverie’s own internal intelligence — with zero external AI dependencies and zero permanent photo storage.'
                    : 'O Atelier Reverie é uma plataforma autónoma de moda circular. Carregue fotografias temporárias de peças que já não usa, estime os painéis de tecido recuperáveis e receba 3 propostas de design distintas e validadas pela inteligência própria do Atelier Reverie — sem depender de IA externa e sem guardar as fotografias originais.'}
                </p>
              </div>

              <div className="pt-8 space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#141413] text-[#FAF8F5] text-sm font-medium hover:bg-[#2B2A27] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{isEn ? 'Create Account / Sign In' : 'Criar Conta / Entrar'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={enterDemoMode}
                    className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#141413] text-[#141413] text-sm font-medium hover:bg-[#F2EDE6] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.landing.ctaExploreDemo}
                  </button>
                </div>

                <div className="pt-6 border-t border-[#E5DFD5] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#5C564F]">
                  <span>
                    {isEn
                      ? 'Proprietary 12-Module Atelier Intelligence'
                      : 'Inteligência Proprietária Atelier (12 Módulos)'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isEn ? 'Zero External AI APIs' : 'Sem IA Externa de Terceiros'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isEn
                      ? 'Zero Source Photo Retention (EU GDPR)'
                      : 'Zero Retenção de Fotos (RGPD UE)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[340px] lg:min-h-[480px] overflow-hidden border border-[#E5DFD5] bg-[#F2EDE6]">
                <StudioImage
                  src={STUDIO_ASSETS.heroAtelier}
                  alt={t.landing.heroTitle}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Section: The Textile Waste Problem */}
        <section id="waste" className="border-t border-[#E5DFD5] bg-[#F2EDE6]/60 py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="inline-flex items-center gap-2 text-xs text-[#8C7355]">
                <Leaf className="w-3.5 h-3.5" />
                <span>{isEn ? 'WHY CIRCULAR RECONSTRUCTION MATTERS' : 'O PROBLEMA DO DESPERDÍCIO TÊXTIL'}</span>
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal leading-tight">
                {isEn
                  ? 'Most discarded clothing still holds structurally sound fabric.'
                  : 'A maioria da roupa descartada ainda guarda tecido estruturalmente íntegro.'}
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-4 text-sm text-[#5C564F] leading-relaxed">
              <p>
                {isEn
                  ? 'Every season, millions of garments are abandoned due to minor fit changes, localized wear, or shifting trends — even when large fabric panels across legs, backs, skirts, and bodices remain intact. Turning those existing materials into a new garment is rarely blocked by lack of cloth alone; it is blocked by the technical gap between imagination and real pattern geometry.'
                  : 'Todos os anos, milhões de peças de vestuário são abandonadas por pequenas alterações de tamanho, desgaste localizado ou mudança de estilo — mesmo quando grandes painéis de tecido em pernas, costas, saias e corpos permanecem em excelente estado. Transformar essa roupa numa peça nova raramente falha por falta de intenção; falha pela distância técnica entre a ideia e a geometria real dos moldes.'}
              </p>
              <p>
                {isEn
                  ? 'Atelier Reverie bridges that gap honestly: instead of generating unrealistic fantasy images that ignore how much fabric a pair of jeans or two T-shirts actually provide, every proposal starts from real recovered panel areas, seam losses, and construction compatibility.'
                  : 'O Atelier Reverie fecha essa lacuna com rigor técnico: em vez de gerar imagens de fantasia que ignoram quanto tecido existe realmente numas calças de ganga ou em duas T-shirts, cada proposta nasce da área real de painéis recuperáveis, perdas de costura e compatibilidade de confeção.'}
              </p>
            </div>
          </div>
        </section>

        {/* Dedicated Section: Proprietary Atelier Reverie Fashion-Design Intelligence */}
        <section id="intelligence" className="border-t border-[#E5DFD5] bg-white py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-12">
            <div className="grid lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="inline-flex items-center gap-2 text-xs text-[#8C7355]">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? 'PROPRIETARY ATELIER REVERIE INTELLIGENCE'
                      : 'INTELIGÊNCIA DE DESIGN PROPRIETÁRIA ATELIER REVERIE'}
                  </span>
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
                  {isEn
                    ? 'An internal fashion-engineering engine — built for material reality, not external black boxes.'
                    : 'Um motor interno de engenharia de moda — desenhado para a realidade têxtil, sem caixas negras externas.'}
                </h2>
              </div>
              <div className="lg:col-span-5">
                <div className="border border-[#E5DFD5] bg-[#FAF8F5] p-4 text-xs text-[#5C564F] leading-relaxed">
                  <span className="font-medium text-[#141413]">
                    {isEn ? 'Visual transparency:' : 'Transparência visual:'}
                  </span>{' '}
                  {isEn
                    ? 'All design reasoning, recovery calculations, and 2D cutting layouts run internally inside Atelier Reverie with zero third-party AI APIs. Current previews are procedural textile composites and technical flats; proprietary neural visual weights are architecturally specified for future training.'
                    : 'Todo o raciocínio de design, cálculo de recuperação e encaixe 2D correm internamente no Atelier Reverie sem APIs de IA de terceiros. As vistas atuais são composições têxteis procedimentais e desenhos técnicos; os pesos neurais próprios encontram-se especificados em arquitetura para treino futuro.'}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {proprietaryCapabilities.map((cap) => (
                <div key={cap.code} className="border-t border-[#E5DFD5] pt-5 space-y-2.5">
                  <span className="font-mono text-xs text-[#8C7355]">{cap.code}.</span>
                  <h3 className="font-editorial text-2xl text-[#141413]">{cap.title}</h3>
                  <p className="text-sm text-[#5C564F] leading-relaxed">{cap.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Step Creation Process & Material Feasibility */}
        <section id="process" className="border-t border-[#E5DFD5] bg-[#FAF8F5] py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="max-w-2xl mb-12 space-y-2">
              <p className="text-xs text-[#8C7355]">
                {isEn
                  ? '1. SOURCE CLOTHES → 2. TARGET GARMENT & SIZE → 3. 3 FEASIBILITY-CHECKED PROPOSALS'
                  : '1. PEÇAS DE ORIGEM → 2. NOVA PEÇA E TAMANHO → 3. 3 PROPOSTAS VALIDADAS'}
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
                {t.landing.journeyTitle}
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {t.landing.journeySteps.map((item) => (
                <div
                  key={item.step}
                  className="bg-white border border-[#E5DFD5] p-6 space-y-2.5"
                >
                  <span className="font-mono text-xs text-[#8C7355] tabular-nums">
                    {item.step}.
                  </span>
                  <h3 className="font-editorial text-2xl text-[#141413]">{item.title}</h3>
                  <p className="text-sm text-[#5C564F] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Illustrative Transformation Showcase (Explicitly Labelled) */}
        <section id="transformation" className="border-t border-[#E5DFD5] bg-white py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7 space-y-8">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 border border-[#8C7355]/40 bg-[#F2EDE6] text-[#8C7355] font-mono text-[10px]">
                      {isEn ? 'ILLUSTRATIVE EXAMPLE' : 'EXEMPLO ILUSTRATIVO'}
                    </span>
                    <p className="text-xs text-[#8C7355]">{t.landing.showcaseKicker}</p>
                  </div>
                  <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
                    {t.landing.showcaseTitle}
                  </h2>
                  <p className="text-sm text-[#5C564F] leading-relaxed max-w-2xl">
                    {t.landing.showcaseDesc}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#5C564F] mb-4">{t.landing.sourceGarmentsLabel}</p>
                  <div className="grid sm:grid-cols-2 gap-5">
                    {sourceShowcase.map((item) => (
                      <div key={item.title} className="bg-[#FAF8F5] border border-[#E5DFD5]">
                        <div className="aspect-[4/3] overflow-hidden bg-[#F2EDE6]">
                          <StudioImage
                            src={item.img}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4">
                          <h3 className="text-sm font-medium text-[#141413]">{item.title}</h3>
                          <p className="text-xs font-mono text-[#5C564F] mt-1 tabular-nums">
                            {item.meta}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-[#FAF8F5] border border-[#E5DFD5]">
                  <div className="aspect-[3/4] overflow-hidden bg-[#F2EDE6] relative">
                    <StudioImage
                      src={STUDIO_ASSETS.rockEveningDress}
                      alt={t.landing.resultGarmentLabel}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#141413]/90 text-[#FAF8F5] font-mono text-[10px]">
                      {isEn ? 'ILLUSTRATIVE CONCEPT' : 'EXEMPLO ILUSTRATIVO'}
                    </span>
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#5C564F]">
                      <span>{t.landing.resultGarmentLabel}</span>
                      <span className="font-mono text-[#1B6B4A] font-medium">
                        {t.feasibilityStatuses.FEASIBLE}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl text-[#141413]">
                      {isEn
                        ? 'Nocturne Corset Rock Evening Dress'
                        : 'Vestido de Noite Rock Corpete Nocturne'}
                    </h3>
                    <div className="pt-3 border-t border-[#E5DFD5] grid grid-cols-3 gap-4 text-xs">
                      <div>
                        <span className="text-[#5C564F] block">
                          {isEn ? 'Recovered' : 'Recuperado'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          €0.00
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {isEn ? 'DIY Ind. Est.' : 'Est. Ind. DIY'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          ~€22
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {isEn ? 'Atelier Ind. Est.' : 'Est. Ind. Ateliê'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          ~€183
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#5C564F] pt-1">
                      {isEn
                        ? 'Illustrative studio reference values — indicative estimates only, not binding atelier quotations.'
                        : 'Valores ilustrativos de referência — apenas estimativas indicativas, não constituem orçamento vinculativo.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Circular Fashion Benefits & Privacy Guarantees */}
        <section id="benefits" className="border-t border-[#E5DFD5] bg-[#FAF8F5] py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-12">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs text-[#8C7355]">
                {isEn ? 'CIRCULAR FASHION & PRIVACY BY DESIGN' : 'MODA CIRCULAR E PRIVACIDADE POR CONCEÇÃO'}
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
                {t.landing.pillarsTitle}
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {circularBenefits.map((benefit, idx) => (
                <div key={benefit.title} className="bg-white border border-[#E5DFD5] p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#8C7355]">
                    <span className="font-mono">0{idx + 1}.</span>
                    {idx === 0 ? (
                      <Leaf className="w-4 h-4 text-[#1B6B4A]" />
                    ) : idx === 1 ? (
                      <Scissors className="w-4 h-4 text-[#8C7355]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#141413]" />
                    )}
                  </div>
                  <h3 className="font-editorial text-2xl text-[#141413]">{benefit.title}</h3>
                  <p className="text-sm text-[#5C564F] leading-relaxed">{benefit.desc}</p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E5DFD5] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#5C564F]">
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
                <p>
                  {isEn
                    ? 'Privacy guarantee: uploaded photographs stay exclusively in browser session memory and are never uploaded to third-party AI platforms or stored permanently in Firebase.'
                    : 'Garantia de privacidade: as fotografias carregadas ficam exclusivamente na memória temporária da sessão no navegador e nunca são enviadas para plataformas de IA externas nem armazenadas permanentemente no Firebase.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-[#141413] font-medium underline shrink-0 cursor-pointer"
              >
                {t.landing.gdprLink}
              </button>
            </div>
          </div>
        </section>

        {/* Final Atelier CTA Band */}
        <section id="ateliers" className="border-t border-[#E5DFD5] bg-[#141413] text-[#FAF8F5] py-16">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs text-[#C7B8A1] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? 'Proprietary Fashion Intelligence · Exportable Dossiers · Zero External AI'
                    : 'Inteligência de Moda Própria · Dossiers Exportáveis · Sem IA Externa'}
                </span>
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#FAF8F5]">
                {isEn
                  ? 'Ready to transform old clothes into a bespoke new creation?'
                  : 'Pronta para transformar roupa antiga numa peça completamente nova?'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-6 py-3.5 bg-[#FAF8F5] text-[#141413] text-sm font-medium hover:bg-[#E5DFD5] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isEn ? 'Sign In / Register' : 'Entrar / Registar'}
              </button>
              <button
                type="button"
                onClick={enterDemoMode}
                className="px-6 py-3.5 border border-[#5C564F] text-[#FAF8F5] text-sm hover:border-[#FAF8F5] transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.landing.ctaExploreDemo}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5DFD5] bg-[#FAF8F5] py-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C564F]">
          <p>{t.landing.footerNote}</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-[#141413] underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              {t.landing.gdprLink}
            </button>
            <button
              type="button"
              onClick={() => setLanguage(language === 'pt-PT' ? 'en' : 'pt-PT')}
              className="hover:text-[#141413] transition-colors cursor-pointer"
            >
              {language === 'pt-PT' ? 'Switch to English' : 'Mudar para Português (PT)'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
