import type {
  DataProvenance,
  FabricType,
  FashionStyle,
  FeasibilityStatus,
  GarmentCategory,
  GarmentCondition,
  Language,
  StretchLevel,
  StudioSection,
  TargetGarmentCategory,
  ValidationStage,
} from '../types/studio';

export const TRANSLATIONS: Record<
  Language,
  {
    brand: string;
    brandSubtitle: string;
    landing: {
      navProcess: string;
      navAtelier: string;
      navEngineering: string;
      navCommercial: string;
      ctaEnterStudio: string;
      ctaStartFree: string;
      ctaExploreDemo: string;
      heroKicker: string;
      heroTitle: string;
      heroSubtitle: string;
      journeyTitle: string;
      journeySteps: Array<{ step: string; title: string; desc: string }>;
      showcaseKicker: string;
      showcaseTitle: string;
      showcaseDesc: string;
      sourceGarmentsLabel: string;
      resultGarmentLabel: string;
      pillarsTitle: string;
      pillars: Array<{ title: string; desc: string }>;
      footerNote: string;
      gdprLink: string;
    };
    auth: {
      signInTitle: string;
      signInSubtitle: string;
      continueWithGoogle: string;
      continueDemoMode: string;
      signOut: string;
      previewBanner: string;
      cloudSynced: string;
      passwordRecoveryNote: string;
    };
    nav: Record<StudioSection, string>;
    dashboard: {
      welcome: string;
      subtitle: string;
      startCreationCta: string;
      resumeSessionCta: string;
      kpiCreations: string;
      kpiSession: string;
      kpiQuotesOrders: string;
      kpiCredits: string;
      recentActivity: string;
      noActivity: string;
      quickActions: string;
      privacyPromiseTitle: string;
      privacyPromiseDesc: string;
    };
    create: {
      title: string;
      subtitle: string;
      privacyBanner: string;
      stepSources: string;
      stepMeasurements: string;
      stepBrief: string;
      stepProposals: string;
      addSourceGarment: string;
      loadDemoPack: string;
      discardSession: string;
      aiConsentTitle: string;
      aiConsentLabel: string;
      aiAnalyzeBtn: string;
      aiAnalyzing: string;
      commercialSizeWarning: string;
      measGroup1Title: string;
      measGroup2Title: string;
      measGroup3Title: string;
      measGroup4Title: string;
      saveBodyToProfileLabel: string;
      targetCategoryLabel: string;
      dynamicCutLabel: string;
      aiRecommendCutLabel: string;
      stylesLabel: string;
      dreamLabel: string;
      dreamPlaceholder: string;
      generateLocalBtn: string;
      regenerateVariationsBtn: string;
      generateLiveAiBtn: string;
      generateDemoBtn: string;
      generating: string;
      proposalsTitle: string;
      compareBtn: string;
      refinePlaceholder: string;
      refineBtn: string;
      refining: string;
      acceptAndSaveBtn: string;
      saveVisualConsentLabel: string;
      generateVisualBtn: string;
      separationNotice: string;
      views: { front: string; back: string; side: string; swatches: string };
    };
    patterns: {
      title: string;
      subtitle: string;
      runOptimizer: string;
      feasibilityTitle: string;
      cuttingLayoutTitle: string;
      patternInventoryTitle: string;
      sewingSequenceTitle: string;
      bodyMeasurementsTitle: string;
      bodyVsGarmentNotice: string;
      rectangularDisclaimer: string;
      printPatternSheet: string;
      exportSvgLayout: string;
      unplacedTitle: string;
      alternativesTitle: string;
      noProjectSelected: string;
    };
    cost: {
      title: string;
      subtitle: string;
      optionA: string;
      optionB: string;
      recoveredMaterials: string;
      additionalFabric: string;
      accessories: string;
      labor: string;
      productionService: string;
      delivery: string;
      platformFee: string;
      taxes: string;
      estimatedTotal: string;
      assumptionsTitle: string;
      priceStageNotice: string;
      requestAtelierQuote: string;
      sustainabilityTitle: string;
    };
    atelier: {
      title: string;
      subtitle: string;
      requestQuoteBtn: string;
      exportPackageBtn: string;
      quotationsTitle: string;
      approveQuote: string;
      ordersTitle: string;
      paymentNotice: string;
      unconfiguredPartnersNotice: string;
    };
    creations: {
      title: string;
      subtitle: string;
      emptyTitle: string;
      emptyDesc: string;
      openInPatterns: string;
      openInCost: string;
      openInQuotes: string;
      exportDossier: string;
    };
    account: {
      title: string;
      profileSection: string;
      gdprSection: string;
      exportMyData: string;
      deleteMyData: string;
      creditsSection: string;
      plansSection: string;
      notificationsSection: string;
    };
    admin: {
      title: string;
      subtitle: string;
      accessDenied: string;
      pricingConfig: string;
      saveConfig: string;
      partnersManagement: string;
      revenueOverview: string;
    };
    categories: Record<GarmentCategory, string>;
    targetCategories: Record<TargetGarmentCategory, string>;
    fabrics: Record<FabricType, string>;
    styles: Record<FashionStyle, string>;
    conditions: Record<GarmentCondition, string>;
    stretchLevels: Record<StretchLevel, string>;
    provenance: Record<DataProvenance, string>;
    validationStages: Record<ValidationStage, string>;
    feasibilityStatuses: Record<FeasibilityStatus, string>;
    common: {
      save: string;
      cancel: string;
      delete: string;
      edit: string;
      confirm: string;
      close: string;
      loading: string;
      back: string;
      next: string;
      search: string;
    };
  }
> = {
  'pt-PT': {
    brand: 'ATELIER REVERIE',
    brandSubtitle: 'Estúdio de Criação Circular & Upcycling Têxtil Assistido por IA',
    landing: {
      navProcess: 'Como Funciona',
      navAtelier: 'Transformação',
      navEngineering: 'Engenharia',
      navCommercial: 'Produção',
      ctaEnterStudio: 'Entrar no Estúdio',
      ctaStartFree: 'Criar Nova Peça',
      ctaExploreDemo: 'Explorar Demonstração',
      heroKicker: 'Sessões Privadas de Upcycling · Engenharia Têxtil · Moda Circular',
      heroTitle: 'A sua roupa antiga. A sua imaginação. Uma criação completamente nova.',
      heroSubtitle:
        'Carregue fotografias temporárias das peças que pretende transformar, escolha a peça alvo, o corte e o estilo, e receba 3 propostas originais com avaliação técnica independente — sem guarda-roupa digital nem retenção das suas fotografias originais.',
      journeyTitle: 'Da sessão temporária à peça validada em seis etapas claras',
      journeySteps: [
        {
          step: '01',
          title: 'Fotografias Temporárias',
          desc: 'Carregue fotografias das peças a transformar apenas na memória da sessão ativa. Nunca são guardadas permanentemente.',
        },
        {
          step: '02',
          title: 'Materiais e Medidas',
          desc: 'Identifique tecidos, danos e 4 tipos de medidas distintos (peça original, painéis recuperados, corpo e peça final).',
        },
        {
          step: '03',
          title: 'Peça, Corte e Estilo',
          desc: 'Escolha a nova peça e selecione cortes dinâmicos específicos da categoria (ou deixe o motor recomendar).',
        },
        {
          step: '04',
          title: '3 Propostas Atelier',
          desc: 'Compare 3 propostas distintas, refine por texto livre e avalie limitações técnicas honestas.',
        },
        {
          step: '05',
          title: 'Aceitação Explícita',
          desc: 'Só quando aceitar uma criação é que o projeto é guardado — sempre sem as fotografias originais.',
        },
        {
          step: '06',
          title: 'Moldes e Custos',
          desc: 'Exporte plano de corte 2D SVG, ficha técnica imprimível, estimativa DIY ou dossier para ateliê.',
        },
      ],
      showcaseKicker: 'Caso Ilustrativo de Estúdio · 4 Peças Reaproveitadas',
      showcaseTitle: 'De quatro peças sem uso a um vestido de noite rock sob medida',
      showcaseDesc:
        'Calças de ganga índigo, saia plissada preta, camisa branca de algodão e camisola vermelha de lã decompostas em painéis úteis e reconstruídas numa criação original.',
      sourceGarmentsLabel: 'Peças de Origem (Sessão Temporária)',
      resultGarmentLabel: 'Exemplo Ilustrativo de Resultado',
      pillarsTitle: 'Privacidade real nas fotografias. Rigor técnico honesto nos moldes.',
      pillars: [
        {
          title: 'Zero Retenção de Fotografias Originais',
          desc: 'As fotografias das suas roupas antigas existem apenas durante a sessão de criação para análise interna e são descartadas automaticamente. Apenas os projetos que aceitar são guardados.',
        },
        {
          title: 'Validação Técnica Independente e Honesta',
          desc: 'A geração de propostas e a verificação geométrica 2D correm em camadas separadas. Nunca declaramos uma peça pronta para produção sem medições físicas dos painéis.',
        },
        {
          title: 'Cortes Dinâmicos e Custos Transparentes',
          desc: 'Os cortes mudam conforme a peça escolhida (vestido, calças, saia, casaco, etc.) e a estimativa separa sempre valores indicativos de orçamentos confirmados.',
        },
      ],
      footerNote: '© 2026 Atelier Reverie · Estúdio de Criação Circular · Conformidade RGPD (UE)',
      gdprLink: 'Privacidade e RGPD',
    },
    auth: {
      signInTitle: 'Aceda ao seu Estúdio Privado',
      signInSubtitle:
        'Guarde apenas os projetos que aceitar explicitamente, com sincronização segura na nuvem Firebase e zero armazenamento permanente de fotografias de origem.',
      continueWithGoogle: 'Continuar com Google',
      continueDemoMode: 'Explorar Estúdio em Modo Demonstração',
      signOut: 'Terminar Sessão',
      previewBanner:
        'Modo de demonstração local — o Motor Proprietário Atelier Reverie funciona localmente; inicie sessão ou crie conta para guardar projetos no Firebase.',
      cloudSynced: 'Sincronizado com Firebase',
      passwordRecoveryNote:
        'Autenticação segura via Email/Password ou conta Google gerida pelo Firebase Authentication.',
    },
    nav: {
      dashboard: 'O Meu Atelier',
      create: 'Criar Peça',
      creations: 'Os Meus Projetos',
      account: 'Conta',
      partner: 'Portal de Ateliê',
      admin: 'Administração',
    },
    dashboard: {
      welcome: 'Bem-vinda ao seu Atelier de Criação Circular',
      subtitle:
        'Transforme peças de roupa que já não usa numa nova criação personalizada ou acompanhe os seus projetos guardados.',
      startCreationCta: 'Criar peça',
      resumeSessionCta: 'Retomar sessão ativa',
      kpiCreations: 'Projetos Guardados',
      kpiSession: 'Sessão Ativa',
      kpiQuotesOrders: 'Orçamentos / Encomendas',
      kpiCredits: 'Créditos do Atelier',
      recentActivity: 'Atividade Recente',
      noActivity:
        'Ainda não existe atividade registada. Inicie uma nova sessão em "Criar peça".',
      quickActions: 'Ações Rápidas',
      privacyPromiseTitle: 'Sessões Privadas · Zero IA Externa · Sem Guarda-Roupa Digital',
      privacyPromiseDesc:
        'As fotografias das peças que carregar ficam apenas em memória temporária no navegador para análise interna e nunca são enviadas para plataformas de IA externas nem guardadas em base de dados.',
    },
    create: {
      title: 'Criar peça',
      subtitle:
        'Processo guiado em 3 passos: indique que roupa quer reutilizar, defina a nova peça pretendida e compare 3 propostas geradas pelo motor proprietário Atelier Reverie.',
      privacyBanner:
        'Privacidade garantida: as fotografias carregadas nesta sessão ficam apenas na memória temporária do navegador, são analisadas internamente sem envio para IA externa e nunca são gravadas no Firebase, localStorage ou IndexedDB.',
      stepSources: '1. Que roupa quer reutilizar?',
      stepMeasurements: 'Medidas Opcionais',
      stepBrief: '2. O que gostaria de criar?',
      stepProposals: '3. Gerar 3 propostas',
      addSourceGarment: 'Adicionar Peça de Origem',
      loadDemoPack: 'Carregar 4 Peças de Exemplo (Demonstração)',
      discardSession: 'Descartar Sessão',
      aiConsentTitle: 'Análise Visual Interna Atelier Reverie (Local no Navegador)',
      aiConsentLabel:
        'Autorizo a análise visual local das fotografias temporárias desta sessão pelo motor interno do Atelier Reverie (sem envio para servidores ou modelos externos).',
      aiAnalyzeBtn: 'Analisar Fotografias Internamente',
      aiAnalyzing: 'A analisar cores e pistas visuais localmente...',
      commercialSizeWarning:
        'O tamanho comercial (XS–XXXL) gera uma estimativa automática realista de tecido aproveitável (intervalo), mas não substitui medições físicas em centímetros para corte definitivo.',
      measGroup1Title: 'A. Medidas da Peça de Origem (plana)',
      measGroup2Title: 'B. Painéis de Tecido Recuperados (cm)',
      measGroup3Title: 'C. Medidas Corporais (apenas sessão)',
      measGroup4Title: 'D. Medidas Desejadas da Peça Final (cm)',
      saveBodyToProfileLabel:
        'Guardar também estas medidas corporais no meu perfil para sessões futuras (opcional)',
      targetCategoryLabel: 'Peça a Criar (Categoria Alvo)',
      dynamicCutLabel: 'Corte / Silhueta Específico da Categoria',
      aiRecommendCutLabel: 'Deixar o motor Atelier recomendar o corte adequado aos tecidos',
      stylesLabel: 'Estilos Estéticos (selecione 1 ou mais)',
      dreamLabel: 'Descreva a peça que imagina',
      dreamPlaceholder:
        'Ex.: Quero um vestido de noite sofisticado de estilo rock com corte assimétrico, cintura marcada e contraste de texturas entre a ganga e a lã preta...',
      generateLocalBtn: 'Gerar 3 Propostas (Motor Atelier)',
      regenerateVariationsBtn: 'Gerar 3 Novas Variações',
      generateLiveAiBtn: 'Gerar 3 Propostas (Motor Atelier)',
      generateDemoBtn: 'Gerar 3 Propostas de Demonstração',
      generating: 'A criar 3 propostas distintas...',
      proposalsTitle: '3 Propostas Geradas para Comparação',
      compareBtn: 'Comparar Lado a Lado',
      refinePlaceholder:
        'Ex.: Encurte 10 cm na bainha, reforce a cintura em ganga ou simplifique as mangas...',
      refineBtn: 'Refinar Proposta',
      refining: 'A aplicar refinamento...',
      acceptAndSaveBtn: 'Aceitar e Guardar Projeto',
      saveVisualConsentLabel:
        'Guardar também a pré-visualização procedimental desta proposta aceite (nunca guarda fotografias de origem)',
      generateVisualBtn: 'Gerar Vista Procedimental',
      separationNotice:
        'Separação obrigatória: as propostas geradas começam como avaliação preliminar. A viabilidade técnica real depende de medições físicas dos painéis e validação geométrica 2D.',
      views: {
        front: 'Vista Frontal',
        back: 'Vista Traseira',
        side: 'Perfil',
        swatches: 'Alocação Têxtil',
      },
    },
    patterns: {
      title: 'Moldes Técnicos & Otimizador 2D',
      subtitle:
        'Encaixe geométrico 2D preliminar sobre painéis recuperados, relatório honesto de exequibilidade e exportação SVG/impressão.',
      runOptimizer: 'Recalcular Encaixe 2D',
      feasibilityTitle: 'Relatório Técnico de Exequibilidade',
      cuttingLayoutTitle: 'Plano de Corte 2D (Aproximação Retangular Preliminar)',
      patternInventoryTitle: 'Peças de Molde Necessárias',
      sewingSequenceTitle: 'Instruções de Corte e Sequência de Costura',
      bodyMeasurementsTitle: 'Medidas Corporais vs. Peça Final',
      bodyVsGarmentNotice:
        'As medidas corporais são distintas das medidas finais da peça, que acrescentam folgas de vestibilidade e 1,5 cm de margem de costura.',
      rectangularDisclaimer:
        'Aviso de rigor técnico: o encaixe 2D usa caixas retangulares preliminares (bounding boxes). Cavas curvas, pinças e bordas irregulares devem ser validados fisicamente antes do corte final.',
      printPatternSheet: 'Imprimir Ficha Técnica',
      exportSvgLayout: 'Exportar Plano de Corte (SVG)',
      unplacedTitle: 'Peças sem Encaixe nos Painéis Atuais',
      alternativesTitle: 'Alternativas Recomendadas para os Tecidos Disponíveis',
      noProjectSelected:
        'Aceite primeiro uma criação em "Criar Peça" ou selecione um projeto em "Os Meus Projetos".',
    },
    cost: {
      title: 'Estimativa de Custos da Criação',
      subtitle:
        'Comparação transparente entre confeção própria (DIY) e confeção em ateliê, separando estimativa indicativa de orçamento confirmado.',
      optionA: 'Opção A · Confeção Própria (DIY)',
      optionB: 'Opção B · Ateliê Profissional',
      recoveredMaterials: 'Materiais recuperados das suas peças',
      additionalFabric: 'Tecido complementar',
      accessories: 'Forro, linhas, fechos e retrosaria',
      labor: 'Mão-de-obra especializada',
      productionService: 'Serviço técnico de ateliê',
      delivery: 'Envio e recolha',
      platformFee: 'Comissão da plataforma',
      taxes: 'IVA aplicável',
      estimatedTotal: 'Valor Estimado a Pagar',
      assumptionsTitle: 'Pressupostos Configuráveis',
      priceStageNotice:
        'Estimativa indicativa — não constitui preço vinculativo até orçamento formal confirmado por um ateliê parceiro.',
      requestAtelierQuote: 'Avançar para Orçamentos',
      sustainabilityTitle: 'Impacto Circular da Criação',
    },
    atelier: {
      title: 'Orçamentos e Encomendas',
      subtitle:
        'Exporte o dossier técnico do seu projeto aceite ou acompanhe pedidos de orçamento, valores a pagar e estados de confeção.',
      requestQuoteBtn: 'Registar Pedido de Orçamento (Demonstração)',
      exportPackageBtn: 'Exportar Dossier Técnico (JSON)',
      quotationsTitle: 'Pedidos de Orçamento',
      approveQuote: 'Confirmar Orçamento e Ver Valor a Pagar',
      ordersTitle: 'Encomendas e Valor a Pagar',
      paymentNotice:
        'O valor a pagar é apresentado de forma transparente em cada encomenda. O pagamento online ainda não está ativo — nenhuma cobrança é efetuada nesta versão.',
      unconfiguredPartnersNotice:
        'Rede de ateliês parceiros reais ainda por configurar. Os perfis abaixo estão assinalados como exemplos de demonstração para testar o fluxo de orçamentos.',
    },
    creations: {
      title: 'Os Meus Projetos',
      subtitle:
        'Projetos que aceitou e guardou explicitamente — sempre sem armazenamento das fotografias originais de origem.',
      emptyTitle: 'Ainda não tem projetos guardados',
      emptyDesc:
        'Vá a "Criar Peça", compare 3 propostas e clique em "Aceitar e Guardar Projeto" para manter o seu projeto aqui.',
      openInPatterns: 'Moldes e Corte 2D',
      openInCost: 'Custos',
      openInQuotes: 'Orçamentos',
      exportDossier: 'Exportar Dossier',
    },
    account: {
      title: 'A Minha Conta & Privacidade (RGPD)',
      profileSection: 'Perfil, Consentimentos e Medidas Opcionais',
      gdprSection: 'Privacidade e Proteção de Dados (RGPD)',
      exportMyData: 'Exportar Os Meus Dados (JSON)',
      deleteMyData: 'Eliminar Todos os Meus Dados',
      creditsSection: 'Créditos Atelier',
      plansSection: 'Planos e Valores Mensais Indicativos',
      notificationsSection: 'Notificações',
    },
    admin: {
      title: 'Administração da Plataforma',
      subtitle:
        'Gestão protegida de parâmetros base de estimativa, IVA, comissões e estado de integrações externas.',
      accessDenied: 'Acesso restrito a administradores verificados.',
      pricingConfig: 'Parâmetros Base de Estimativa e Fiscalidade',
      saveConfig: 'Guardar Configuração Global',
      partnersManagement: 'Registo de Ateliês (Estado de Integração)',
      revenueOverview: 'Resumo Operacional',
    },
    categories: {
      jeans: 'Calças de Ganga',
      trousers: 'Calças',
      skirt: 'Saia',
      dress: 'Vestido',
      shirt: 'Camisa',
      tshirt: 'T-shirt',
      sweater: 'Camisola',
      jacket: 'Casaco',
      coat: 'Sobretudo',
      blouse: 'Blusa',
      top: 'Top',
      corset: 'Corpete / Espartilho',
      fabric_remnant: 'Retalho / Tecido Avulso',
      other: 'Outra Peça',
    },
    targetCategories: {
      dress: 'Vestido',
      skirt: 'Saia',
      trousers: 'Calças',
      jacket: 'Casaco',
      coat: 'Sobretudo',
      shirt: 'Camisa',
      blouse: 'Blusa',
      top: 'Top',
      corset: 'Corpete / Espartilho',
      two_piece: 'Conjunto de Duas Peças',
      custom: 'Peça Personalizada',
    },
    fabrics: {
      denim: 'Ganga (Denim)',
      cotton: 'Algodão',
      linen: 'Linho',
      wool: 'Lã / Merino',
      polyester: 'Poliéster',
      silk: 'Seda',
      leather: 'Pele',
      elastane: 'Elastano',
      mixed: 'Tecido Misto',
      unknown: 'Desconhecido',
    },
    styles: {
      rock: 'Rock',
      punk: 'Punk',
      gothic: 'Gótico',
      elegant: 'Elegante',
      luxury: 'Luxo',
      party: 'Festa / Noite',
      vintage: 'Vintage',
      bohemian: 'Boémio',
      minimalist: 'Minimalista',
      casual: 'Casual',
      streetwear: 'Streetwear',
      avant_garde: 'Vanguarda',
      romantic: 'Romântico',
      futuristic: 'Futurista',
    },
    conditions: {
      excellent: 'Excelente',
      good: 'Bom',
      fair: 'Razoável',
      worn: 'Desgastado',
    },
    stretchLevels: {
      none: 'Sem elasticidade',
      low: 'Baixa',
      medium: 'Média',
      high: 'Alta',
    },
    provenance: {
      visually_detected: 'Detetado visualmente',
      standard_size_estimate: 'Estimativa por tamanho comercial',
      ai_estimated: 'Estimado por IA',
      user_reported_garment: 'Medidas da peça (utilizador)',
      user_confirmed: 'Confirmado pelo utilizador',
      physically_measured: 'Medido fisicamente (painel)',
    },
    validationStages: {
      creative_concept: 'Conceito Criativo',
      standard_size_estimate: 'Estimativa por Tamanho Comercial',
      preliminary_technical: 'Avaliação Técnica Preliminar',
      measurements_required: 'Medições Físicas Obrigatórias',
      technically_evaluated: 'Tecnicamente Avaliado (2D Preliminar)',
      feasible_with_additional_materials: 'Exequível com Materiais Adicionais',
      not_feasible: 'Não Exequível nos Painéis Atuais',
      requires_atelier_validation: 'Requer Validação de Ateliê',
      production_ready: 'Pronto para Produção (Validado por Ateliê)',
    },
    feasibilityStatuses: {
      FEASIBLE: 'EXEQUÍVEL (AVALIAÇÃO 2D)',
      FEASIBLE_WITH_ADDITIONAL_MATERIALS: 'EXEQUÍVEL COM MATERIAIS ADICIONAIS',
      MEASUREMENTS_REQUIRED: 'MEDIÇÕES FÍSICAS NECESSÁRIAS',
      REQUIRES_ATELIER_VALIDATION: 'REQUER VALIDAÇÃO DE ATELIÊ',
      NOT_FEASIBLE: 'NÃO EXEQUÍVEL',
    },
    common: {
      save: 'Guardar',
      cancel: 'Cancelar',
      delete: 'Eliminar',
      edit: 'Editar',
      confirm: 'Confirmar',
      close: 'Fechar',
      loading: 'A carregar...',
      back: 'Voltar',
      next: 'Seguinte',
      search: 'Pesquisar',
    },
  },
  en: {
    brand: 'ATELIER REVERIE',
    brandSubtitle: 'Session-Based Circular Fashion & AI Textile Upcycling Studio',
    landing: {
      navProcess: 'How It Works',
      navAtelier: 'Transformation',
      navEngineering: 'Engineering',
      navCommercial: 'Production',
      ctaEnterStudio: 'Enter Studio',
      ctaStartFree: 'Create New Garment',
      ctaExploreDemo: 'Explore Demo Mode',
      heroKicker: 'Private Upcycling Sessions · Textile Engineering · Circular Fashion',
      heroTitle: 'Your old clothes. Your imagination. A completely new creation.',
      heroSubtitle:
        'Upload temporary photographs of the clothes you want to transform, choose your target garment, dynamic cut, and style, and compare 3 original proposals with honest technical validation — no digital wardrobe and zero permanent storage of your source photos.',
      journeyTitle: 'From temporary session to validated creation in six clear steps',
      journeySteps: [
        {
          step: '01',
          title: 'Temporary Photos',
          desc: 'Upload photos of source garments strictly into active session memory. Original photos are never saved permanently.',
        },
        {
          step: '02',
          title: 'Materials & Measurements',
          desc: 'Capture fabric details, damage, and 4 distinct measurement types (source garment, recovered panels, body, and final garment).',
        },
        {
          step: '03',
          title: 'Garment, Cut & Style',
          desc: 'Choose your target garment and pick category-specific cuts (or let AI recommend suitable silhouettes).',
        },
        {
          step: '04',
          title: '3 AI Proposals',
          desc: 'Compare 3 distinct proposals side-by-side, refine conversationally, and review honest technical limits.',
        },
        {
          step: '05',
          title: 'Explicit Acceptance',
          desc: 'Only the design you explicitly accept is saved — always stripped of original source photographs.',
        },
        {
          step: '06',
          title: 'Patterns & Costing',
          desc: 'Export 2D SVG cutting plans, printable technical dossiers, DIY estimates, or atelier quotation packages.',
        },
      ],
      showcaseKicker: 'Illustrative Studio Case · 4 Reclaimed Garments',
      showcaseTitle: 'From four unworn pieces to an original tailored rock evening dress',
      showcaseDesc:
        'Indigo denim jeans, pleated black skirt, white cotton shirt, and crimson wool sweater decomposed into usable panels and re-engineered into a new creation.',
      sourceGarmentsLabel: 'Source Garments (Temporary Session)',
      resultGarmentLabel: 'Illustrative Result Example',
      pillarsTitle: 'Real photo privacy. Honest pattern engineering.',
      pillars: [
        {
          title: 'Zero Permanent Source Photo Storage',
          desc: 'Photographs of your old garments live strictly in browser memory during the active creation session and are discarded automatically. Only accepted projects are saved.',
        },
        {
          title: 'Honest Independent Technical Validation',
          desc: 'AI design generation and 2D geometric validation remain strictly separate. Nothing is declared production-ready without physical panel measurements.',
        },
        {
          title: 'Dynamic Cuts & Transparent Costing',
          desc: 'Cut options adapt dynamically to the target garment category, and cost breakdowns always separate indicative estimates from confirmed quotations.',
        },
      ],
      footerNote: '© 2026 Atelier Reverie · Circular Fashion Creation Studio · EU GDPR Ready',
      gdprLink: 'Privacy & GDPR',
    },
    auth: {
      signInTitle: 'Sign in to your Private Studio',
      signInSubtitle:
        'Save only the creations you explicitly accept in Firebase, with zero permanent storage of original source garment photographs.',
      continueWithGoogle: 'Continue with Google',
      continueDemoMode: 'Explore Studio in Demo Mode',
      signOut: 'Sign Out',
      previewBanner:
        'Local demonstration mode — Atelier Reverie’s proprietary engine runs locally; sign in or create an account to save projects to Firebase.',
      cloudSynced: 'Synced with Firebase',
      passwordRecoveryNote:
        'Secure Google authentication managed by Firebase Authentication.',
    },
    nav: {
      dashboard: 'My Atelier',
      create: 'Create Garment',
      creations: 'My Projects',
      account: 'Account',
      partner: 'Atelier Portal',
      admin: 'Administration',
    },
    dashboard: {
      welcome: 'Welcome to your Circular Creation Atelier',
      subtitle:
        'Transform garments you no longer wear into a bespoke new piece, or open your saved projects.',
      startCreationCta: 'Create Garment',
      resumeSessionCta: 'Resume active session',
      kpiCreations: 'Saved Projects',
      kpiSession: 'Active Session',
      kpiQuotesOrders: 'Quotes / Orders',
      kpiCredits: 'Atelier Credits',
      recentActivity: 'Recent Activity',
      noActivity:
        'No activity yet. Start your first session via "Create Garment".',
      quickActions: 'Quick Actions',
      privacyPromiseTitle: 'Private Sessions · Zero External AI · No Digital Wardrobe',
      privacyPromiseDesc:
        'Uploaded source photographs stay strictly in temporary browser memory for internal analysis and are never sent to external AI platforms or written to Firestore, localStorage, or IndexedDB.',
    },
    create: {
      title: 'Create Garment',
      subtitle:
        'Guided 3-step creation flow: tell us which clothes to reuse, define what you want to create, and compare 3 proposals from Atelier Reverie’s proprietary engine.',
      privacyBanner:
        'Privacy guarantee: source photos added to this session remain strictly in temporary browser memory, are analyzed internally with zero external AI calls, and are never persisted to Firebase, localStorage, or IndexedDB.',
      stepSources: '1. Which clothes do you want to reuse?',
      stepMeasurements: 'Optional Measurements',
      stepBrief: '2. What would you like to create?',
      stepProposals: '3. Generate 3 proposals',
      addSourceGarment: 'Add Source Garment',
      loadDemoPack: 'Load 4 Demo Sample Garments',
      discardSession: 'Discard Session',
      aiConsentTitle: 'Internal Atelier Reverie Visual Analysis (Local Browser)',
      aiConsentLabel:
        'I consent to local visual analysis of temporary photographs from this session by Atelier Reverie’s internal engine (no external AI servers or third-party APIs).',
      aiAnalyzeBtn: 'Analyze Photos Internally',
      aiAnalyzing: 'Analyzing colors and visual cues locally...',
      commercialSizeWarning:
        'Commercial size (XS–XXXL) automatically estimates a realistic usable fabric range, but never replaces physical centimeter measurements for final cutting.',
      measGroup1Title: 'A. Source Garment Measurements (flat)',
      measGroup2Title: 'B. Recovered Fabric Panels (cm)',
      measGroup3Title: 'C. Body Measurements (session-only)',
      measGroup4Title: 'D. Final Target Garment Measurements (cm)',
      saveBodyToProfileLabel:
        'Also save these body measurements to my profile for future sessions (optional)',
      targetCategoryLabel: 'Target Garment Category',
      dynamicCutLabel: 'Category-Specific Cut / Silhouette',
      aiRecommendCutLabel: 'Let Atelier engine recommend suitable cuts for these fabrics',
      stylesLabel: 'Design Styles (select 1 or more)',
      dreamLabel: 'Describe your desired garment',
      dreamPlaceholder:
        'E.g. I want a sophisticated rock-style evening dress with an asymmetrical silhouette, sculpted waist, and contrasting denim and black wool textures...',
      generateLocalBtn: 'Generate 3 Proposals (Atelier Engine)',
      regenerateVariationsBtn: 'Generate 3 New Variations',
      generateLiveAiBtn: 'Generate 3 Proposals (Atelier Engine)',
      generateDemoBtn: 'Generate 3 Demo Proposals',
      generating: 'Creating 3 distinct proposals...',
      proposalsTitle: '3 Generated Proposals to Compare',
      compareBtn: 'Compare Side-by-Side',
      refinePlaceholder:
        'E.g. Shorten hem by 10 cm, shift bodice to denim, or simplify sleeve construction...',
      refineBtn: 'Refine Proposal',
      refining: 'Applying refinement...',
      acceptAndSaveBtn: 'Accept & Save Project',
      saveVisualConsentLabel:
        'Also save the procedural preview for this accepted proposal (source photos are never saved)',
      generateVisualBtn: 'Render Procedural Preview',
      separationNotice:
        'Strict separation: generated proposals begin as preliminary evaluations. True technical feasibility requires physical panel measurements and 2D geometric validation.',
      views: {
        front: 'Front View',
        back: 'Back View',
        side: 'Side Profile',
        swatches: 'Fabric Allocation',
      },
    },
    patterns: {
      title: 'Technical Patterns & 2D Optimizer',
      subtitle:
        'Preliminary 2D geometric nesting on recovered panels, honest feasibility diagnostics, and SVG/printable pattern export.',
      runOptimizer: 'Recalculate 2D Layout',
      feasibilityTitle: 'Technical Feasibility Report',
      cuttingLayoutTitle: '2D Cutting Layout (Preliminary Rectangular Approximation)',
      patternInventoryTitle: 'Required Pattern Pieces',
      sewingSequenceTitle: 'Cutting Instructions & Sewing Sequence',
      bodyMeasurementsTitle: 'Body vs. Finished Garment Measurements',
      bodyVsGarmentNotice:
        'Body measurements remain distinct from finished garment pattern dimensions, which include wearing ease and 1.5 cm seam allowances.',
      rectangularDisclaimer:
        'Technical honesty note: 2D nesting uses preliminary rectangular bounding boxes. Curved armholes, darts, and irregular panel contours require physical pattern drafting before final cutting.',
      printPatternSheet: 'Print Technical Sheet',
      exportSvgLayout: 'Export Cutting Layout (SVG)',
      unplacedTitle: 'Unplaced Pattern Pieces',
      alternativesTitle: 'Recommended Alternatives for Available Fabrics',
      noProjectSelected:
        'Accept a creation in "Create Garment" or open one from "My Projects" first.',
    },
    cost: {
      title: 'Creation Cost Estimator',
      subtitle:
        'Transparent comparison between DIY sewing and professional atelier tailoring, separating indicative estimates from confirmed quotations.',
      optionA: 'Option A · Make It Yourself (DIY)',
      optionB: 'Option B · Professional Atelier',
      recoveredMaterials: 'Recovered materials from your source garments',
      additionalFabric: 'Additional fabric',
      accessories: 'Lining, thread, zippers & findings',
      labor: 'Specialized tailoring labor',
      productionService: 'Atelier technical service fee',
      delivery: 'Collection & delivery',
      platformFee: 'Platform service fee',
      taxes: 'Applicable VAT / Taxes',
      estimatedTotal: 'Estimated Amount Due',
      assumptionsTitle: 'Configurable Pricing Assumptions',
      priceStageNotice:
        'Indicative estimate only — not a binding price until formally confirmed by an atelier quotation.',
      requestAtelierQuote: 'Proceed to Quotations',
      sustainabilityTitle: 'Circular Fashion Impact',
    },
    atelier: {
      title: 'Quotations & Orders',
      subtitle:
        'Export your accepted project technical dossier or track quotation requests, amounts due, and tailoring milestones.',
      requestQuoteBtn: 'Log Demo Quotation Request',
      exportPackageBtn: 'Export Technical Dossier (JSON)',
      quotationsTitle: 'Quotation Requests',
      approveQuote: 'Confirm Quote & View Amount Due',
      ordersTitle: 'Orders & Amount Due',
      paymentNotice:
        'The amount due is transparently displayed on each order. Online payment processing is not yet active — no charge is made in this version.',
      unconfiguredPartnersNotice:
        'Live partner atelier network is not yet configured. Entries below are explicitly marked as demonstration examples for testing the workflow.',
    },
    creations: {
      title: 'My Projects',
      subtitle:
        'Projects you explicitly accepted and saved — always without retaining original source garment photographs.',
      emptyTitle: 'No saved projects yet',
      emptyDesc:
        'Open "Create Garment", compare 3 distinct proposals, and click "Accept & Save Project" to keep it here.',
      openInPatterns: 'Patterns & 2D Layout',
      openInCost: 'Costing',
      openInQuotes: 'Quotations',
      exportDossier: 'Export Dossier',
    },
    account: {
      title: 'My Account & Privacy (GDPR)',
      profileSection: 'Profile, Consents & Optional Body Measurements',
      gdprSection: 'Personal Data Protection (GDPR)',
      exportMyData: 'Export My Data (JSON)',
      deleteMyData: 'Delete All My Personal Data',
      creditsSection: 'Atelier Credits',
      plansSection: 'Plans & Indicative Monthly Pricing',
      notificationsSection: 'Notifications',
    },
    admin: {
      title: 'Platform Administration',
      subtitle:
        'Protected console for default estimation parameters, VAT, commissions, and external integration status.',
      accessDenied: 'Restricted to verified administrators.',
      pricingConfig: 'Default Estimation & Tax Parameters',
      saveConfig: 'Save Global Configuration',
      partnersManagement: 'Atelier Directory (Integration Status)',
      revenueOverview: 'Operational Summary',
    },
    categories: {
      jeans: 'Denim Jeans',
      trousers: 'Trousers',
      skirt: 'Skirt',
      dress: 'Dress',
      shirt: 'Shirt',
      tshirt: 'T-shirt',
      sweater: 'Sweater',
      jacket: 'Jacket',
      coat: 'Coat',
      blouse: 'Blouse',
      top: 'Top',
      corset: 'Corset',
      fabric_remnant: 'Fabric Remnant / Cloth',
      other: 'Other Garment',
    },
    targetCategories: {
      dress: 'Dress',
      skirt: 'Skirt',
      trousers: 'Trousers',
      jacket: 'Jacket',
      coat: 'Coat',
      shirt: 'Shirt',
      blouse: 'Blouse',
      top: 'Top',
      corset: 'Corset',
      two_piece: 'Two-Piece Outfit',
      custom: 'Custom Garment',
    },
    fabrics: {
      denim: 'Denim',
      cotton: 'Cotton',
      linen: 'Linen',
      wool: 'Wool / Merino',
      polyester: 'Polyester',
      silk: 'Silk',
      leather: 'Leather',
      elastane: 'Elastane',
      mixed: 'Mixed Fabric',
      unknown: 'Unknown',
    },
    styles: {
      rock: 'Rock',
      punk: 'Punk',
      gothic: 'Gothic',
      elegant: 'Elegant',
      luxury: 'Luxury',
      party: 'Party / Evening',
      vintage: 'Vintage',
      bohemian: 'Bohemian',
      minimalist: 'Minimalist',
      casual: 'Casual',
      streetwear: 'Streetwear',
      avant_garde: 'Avant-Garde',
      romantic: 'Romantic',
      futuristic: 'Futuristic',
    },
    conditions: {
      excellent: 'Excellent',
      good: 'Good',
      fair: 'Fair',
      worn: 'Worn',
    },
    stretchLevels: {
      none: 'No stretch',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    provenance: {
      visually_detected: 'Visually detected',
      standard_size_estimate: 'Commercial size estimate',
      ai_estimated: 'AI-estimated',
      user_reported_garment: 'User-reported garment measurements',
      user_confirmed: 'User-confirmed',
      physically_measured: 'Physically measured (panel)',
    },
    validationStages: {
      creative_concept: 'Creative Concept',
      standard_size_estimate: 'Standard Size Estimate',
      preliminary_technical: 'Preliminary Technical Concept',
      measurements_required: 'Measurements Required',
      technically_evaluated: 'Technically Evaluated (2D Preliminary)',
      feasible_with_additional_materials: 'Feasible with Additional Materials',
      not_feasible: 'Not Feasible on Current Panels',
      requires_atelier_validation: 'Requires Atelier Validation',
      production_ready: 'Production-Ready (Atelier Approved)',
    },
    feasibilityStatuses: {
      FEASIBLE: 'FEASIBLE (2D EVALUATED)',
      FEASIBLE_WITH_ADDITIONAL_MATERIALS: 'FEASIBLE WITH ADDITIONAL MATERIALS',
      MEASUREMENTS_REQUIRED: 'PHYSICAL MEASUREMENTS REQUIRED',
      REQUIRES_ATELIER_VALIDATION: 'REQUIRES ATELIER VALIDATION',
      NOT_FEASIBLE: 'NOT FEASIBLE',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      confirm: 'Confirm',
      close: 'Close',
      loading: 'Loading...',
      back: 'Back',
      next: 'Next',
      search: 'Search',
    },
  },
};
