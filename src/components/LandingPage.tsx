import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_ASSETS } from '../data/seedStudio';
import { StudioImage } from './GarmentIllustration';

interface LandingPageProps {
  onOpenAuth: () => void;
  onOpenPrivacy: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth, onOpenPrivacy }) => {
  const { t, language, setLanguage, enterDemoMode } = useStudio();

  const sourceShowcase = [
    {
      img: STUDIO_ASSETS.denimJeans,
      title: language === 'en' ? 'Indigo Raw Denim Jeans' : 'Calças de Ganga Índigo',
      meta: language === 'en' ? '6 panels · 0.78 m² usable' : '6 painéis · 0,78 m² útil',
    },
    {
      img: STUDIO_ASSETS.blackSkirt,
      title: language === 'en' ? 'Pleated Black Wool Skirt' : 'Saia Midi Plissada Preta',
      meta: language === 'en' ? '3 panels · 0.69 m² usable' : '3 painéis · 0,69 m² útil',
    },
    {
      img: STUDIO_ASSETS.whiteShirt,
      title: language === 'en' ? 'White Cotton Poplin Shirt' : 'Camisa Branca de Algodão',
      meta: language === 'en' ? '6 panels · 0.72 m² usable' : '6 painéis · 0,72 m² útil',
    },
    {
      img: STUDIO_ASSETS.redSweater,
      title: language === 'en' ? 'Crimson Merino Knit Sweater' : 'Camisola Vermelha Merino',
      meta: language === 'en' ? '5 panels · Ribbed trims' : '5 painéis · Acabamentos',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141413]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E5DFD5]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#top"
            className="font-editorial text-xl tracking-[0.16em] text-[#141413] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: 4 clean single-line text links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm text-[#5C564F]"
          >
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
            <a
              href="#engineering"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {t.landing.navEngineering}
            </a>
            <a
              href="#ateliers"
              className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
            >
              {t.landing.navCommercial}
            </a>
          </nav>

          {/* Zone 3: Language switcher + 1 primary CTA */}
          <div className="flex items-center gap-4 shrink-0">
            <div
              role="group"
              aria-label={language === 'en' ? 'Language selector' : 'Seletor de idioma'}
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
              {t.landing.ctaEnterStudio}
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
                  {t.landing.heroSubtitle}
                </p>
              </div>

              <div className="pt-8 space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#141413] text-[#FAF8F5] text-sm font-medium hover:bg-[#2B2A27] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{t.landing.ctaStartFree}</span>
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
                    {language === 'en'
                      ? 'Textile Recovery & 2D Pattern Engineering'
                      : 'Recuperação Têxtil & Engenharia de Moldes 2D'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">PT-PT / EN</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {language === 'en'
                      ? 'Zero Source Photo Retention (GDPR)'
                      : 'Zero Retenção de Fotos de Origem (RGPD)'}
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

        {/* 6-Step Transformation Journey */}
        <section id="process" className="border-t border-[#E5DFD5] bg-white py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="max-w-2xl mb-12">
              <p className="text-xs text-[#8C7355] mb-3">
                {language === 'en'
                  ? '1. SOURCE CLOTHES → 2. TARGET GARMENT & STYLE → 3. 3 PROPOSALS & ACCEPTANCE'
                  : '1. PEÇAS DE ORIGEM → 2. NOVA PEÇA, TAMANHO E ESTILO → 3. 3 PROPOSTAS E ACEITAÇÃO'}
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
                {t.landing.journeyTitle}
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-6">
              {t.landing.journeySteps.map((item) => (
                <div
                  key={item.step}
                  className="pt-5 border-t border-[#E5DFD5] flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono text-xs text-[#8C7355] tabular-nums">
                      {item.step}.
                    </span>
                    <h3 className="font-editorial text-2xl text-[#141413] mt-1 mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#5C564F] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Real Multi-Garment Transformation Showcase */}
        <section id="transformation" className="border-t border-[#E5DFD5] py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7 space-y-8">
                <div className="space-y-3">
                  <p className="text-xs text-[#8C7355]">{t.landing.showcaseKicker}</p>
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
                      <div key={item.title} className="bg-white border border-[#E5DFD5]">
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
                <div className="bg-white border border-[#E5DFD5]">
                  <div className="aspect-[3/4] overflow-hidden bg-[#F2EDE6]">
                    <StudioImage
                      src={STUDIO_ASSETS.rockEveningDress}
                      alt={t.landing.resultGarmentLabel}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#5C564F]">
                      <span>{t.landing.resultGarmentLabel}</span>
                      <span className="font-mono text-[#1B6B4A] font-medium">
                        {t.feasibilityStatuses.FEASIBLE}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl text-[#141413]">
                      {language === 'en'
                        ? 'Nocturne Corset Rock Evening Dress'
                        : 'Vestido de Noite Rock Corpete Nocturne'}
                    </h3>
                    <div className="pt-3 border-t border-[#E5DFD5] grid grid-cols-3 gap-4 text-xs">
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'Recovered' : 'Recuperado'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          €0.00
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'DIY Est.' : 'Est. DIY'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          €21.53
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5C564F] block">
                          {language === 'en' ? 'Atelier Est.' : 'Est. Ateliê'}
                        </span>
                        <span className="font-mono tabular-nums text-[#141413] font-medium">
                          €182.80
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Engineering Pillars */}
        <section id="engineering" className="border-t border-[#E5DFD5] bg-white py-20">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <h2 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal max-w-2xl mb-12">
              {t.landing.pillarsTitle}
            </h2>
            <div className="grid md:grid-cols-3 gap-10">
              {t.landing.pillars.map((pillar, idx) => (
                <div key={pillar.title} className="space-y-3 pt-6 border-t border-[#E5DFD5]">
                  <span className="font-mono text-xs text-[#8C7355]">0{idx + 1}.</span>
                  <h3 className="font-editorial text-2xl text-[#141413]">{pillar.title}</h3>
                  <p className="text-sm text-[#5C564F] leading-relaxed">{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Atelier CTA Band */}
        <section id="ateliers" className="border-t border-[#E5DFD5] bg-[#141413] text-[#FAF8F5] py-16">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs text-[#C7B8A1]">
                {language === 'en'
                  ? 'Private Creation Sessions · Exportable Technical Dossiers · Zero Source Photo Storage'
                  : 'Sessões Privadas de Criação · Dossiers Técnicos Exportáveis · Zero Retenção de Fotos'}
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#FAF8F5]">
                {language === 'en'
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
                {t.landing.ctaStartFree}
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
