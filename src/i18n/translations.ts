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
      loadStarterWardrobe: string;
      starterLoaded: string;
      kpiGarments: string;
      kpiRecoverable: string;
      kpiProjects: string;
      kpiRemaining: string;
      kpiCredits: string;
      recentActivity: string;
      noActivity: string;
      quickActions: string;
    };
    wardrobe: {
      title: string;
      subtitle: string;
      addGarment: string;
      emptyTitle: string;
      emptyDesc: string;
      loadUatPack: string;
      missingMeasurementsAlert: string;
      aiAnalyzeBtn: string;
      aiAnalyzing: string;
      commercialSizeWarning: string;
      saveGarment: string;
      photosLabel: string;
      uploadPhoto: string;
      basicInfo: string;
      fabricInfo: string;
      measurementsInfo: string;
      deleteGarment: string;
      openRecovery: string;
    };
    materials: {
      title: string;
      subtitle: string;
      recoveryTab: string;
      libraryTab: string;
      originalArea: string;
      estimatedRecoverable: string;
      confirmedRecovered: string;
      usableCutting: string;
      confirmDisassembly: string;
      disassemblyConfirmed: string;
      editDimensions: string;
      totalArea: string;
      reservedArea: string;
      consumedArea: string;
      remainingArea: string;
      emptyLibrary: string;
    };
    designer: {
      title: string;
      subtitle: string;
      stepGarments: string;
      stepBrief: string;
      stepStyles: string;
      dreamLabel: string;
      dreamPlaceholder: string;
      generateBtn: string;
      generating: string;
      refinePlaceholder: string;
      refineBtn: string;
      refining: string;
      saveProject: string;
      projectSaved: string;
      compareMode: string;
      sendToPatterns: string;
      sendToCost: string;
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
      printPatternSheet: string;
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
      reserveMaterials: string;
      confirmConsumption: string;
    };
    creations: {
      title: string;
      subtitle: string;
      emptyTitle: string;
      emptyDesc: string;
      openInDesigner: string;
      openInPatterns: string;
      openInCost: string;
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
      selectAll: string;
      search: string;
    };
  }
> = {
  'pt-PT': {
    brand: 'ATELIER REVERIE',
    brandSubtitle: 'Estúdio de Upcycling Têxtil & Engenharia de Moda Circular',
    landing: {
      navProcess: 'Processo',
      navAtelier: 'Transformação',
      navEngineering: 'Engenharia',
      navCommercial: 'Ateliês',
      ctaEnterStudio: 'Entrar no Estúdio',
      ctaStartFree: 'Começar no Estúdio',
      ctaExploreDemo: 'Explorar Demonstração',
      heroKicker: 'Moda Circular · Engenharia Têxtil · Alta-Costura Assistida por IA',
      heroTitle: 'A tua roupa antiga. A tua imaginação. Uma criação completamente nova.',
      heroSubtitle:
        'Transforma peças existentes em vestuário original e tecnicamente exequível. Da análise de painéis têxteis à otimização geométrica de corte, moldes técnicos e orçamento de confeção.',
      journeyTitle: 'Do guarda-roupa à confeção profissional em seis etapas',
      journeySteps: [
        { step: '01', title: 'Carregar', desc: 'Regista fotografias de 3, 4 ou mais peças do teu guarda-roupa com detalhes de costura e tecido.' },
        { step: '02', title: 'Analisar', desc: 'A IA identifica silhueta, textura, painéis estruturais e solicita medições físicas em falta.' },
        { step: '03', title: 'Recuperar', desc: 'O motor têxtil decompõe cada peça em painéis individuais e calcula a área útil de corte.' },
        { step: '04', title: 'Desenhar', desc: 'Gera múltiplos conceitos originais fiéis aos tecidos, cores e texturas que realmente possuis.' },
        { step: '05', title: 'Otimizar', desc: 'Validação técnica independente com encaixe geométrico 2D e relatório rigoroso de exequibilidade.' },
        { step: '06', title: 'Criar', desc: 'Obtém moldes técnicos, plano de corte, estimativa de custo ou encomenda a um ateliê parceiro.' },
      ],
      showcaseKicker: 'Caso de Estúdio · 4 Peças Reaproveitadas',
      showcaseTitle: 'De quatro peças esquecidas a um vestido de noite rock de autor',
      showcaseDesc:
        'Calças de ganga índigo, saia plissada preta, camisa branca de algodão e camisola vermelha de merino analisadas painel a painel e reconstruídas numa criação tecnicamente validada.',
      sourceGarmentsLabel: 'Peças Originais Analisadas',
      resultGarmentLabel: 'Criação Validada em Estúdio',
      pillarsTitle: 'Não geramos apenas imagens. Projetamos vestuário manufaturável.',
      pillars: [
        {
          title: 'Motor de Recuperação Têxtil',
          desc: 'Cada peça é tratada como um conjunto de painéis reais (pernas, mangas, costas, cós), descontando margens de costura, sentido do fio e danos visíveis.',
        },
        {
          title: 'Validação Técnica Independente',
          desc: 'O desenho criativo e a engenharia de moldes correm em camadas separadas. Nenhum conceito é marcado como pronto para produção sem validação geométrica.',
        },
        {
          title: 'Custos Transparentes e Ateliês',
          desc: 'Compara confeção própria (DIY) com orçamentos de ateliês profissionais em Portugal, com separação clara entre estimativa e cotação confirmada.',
        },
      ],
      footerNote: '© 2026 Atelier Reverie · Estúdio Digital de Moda Circular · Conformidade RGPD (UE)',
      gdprLink: 'Privacidade e RGPD',
    },
    auth: {
      signInTitle: 'Aceder ao teu Estúdio Privado',
      signInSubtitle: 'Guarda o teu guarda-roupa, inventário de tecidos recuperados, moldes e encomendas na nuvem Firebase.',
      continueWithGoogle: 'Continuar com Google',
      continueDemoMode: 'Explorar Estúdio em Modo Demonstração',
      signOut: 'Terminar Sessão',
      previewBanner: 'Modo de pré-visualização local — inicia sessão com Google para guardar permanentemente no Firebase Firestore.',
      cloudSynced: 'Sincronizado com Firebase',
      passwordRecoveryNote: 'Autenticação segura via conta Google gerida pelo Firebase Authentication.',
    },
    nav: {
      dashboard: 'Painel Principal',
      wardrobe: 'O Meu Guarda-Roupa',
      add_garment: 'Adicionar Peça',
      materials: 'Os Meus Materiais',
      designer: 'Designer de Moda IA',
      creations: 'As Minhas Criações',
      patterns: 'Moldes Técnicos',
      cost_estimator: 'Estimativa de Custos',
      atelier: 'Serviços de Ateliê',
      orders: 'Encomendas',
      account: 'A Minha Conta',
      settings: 'Definições',
      admin: 'Administração',
    },
    dashboard: {
      welcome: 'Bem-vinda ao teu Estúdio Circular',
      subtitle: 'Gere o teu inventário têxtil, valida projetos de upcycling e acompanha a produção.',
      loadStarterWardrobe: 'Carregar 4 Peças de Demonstração',
      starterLoaded: 'Guarda-roupa de demonstração carregado com 4 peças',
      kpiGarments: 'Peças Registadas',
      kpiRecoverable: 'Tecido Útil Recuperável',
      kpiProjects: 'Projetos de Design',
      kpiRemaining: 'Inventário Disponível',
      kpiCredits: 'Créditos IA Disponíveis',
      recentActivity: 'Atividade Recente',
      noActivity: 'Ainda não existe atividade registada. Começa por adicionar peças ao teu guarda-roupa.',
      quickActions: 'Ações Rápidas',
    },
    wardrobe: {
      title: 'O Meu Guarda-Roupa',
      subtitle: 'Carrega fotografias das tuas peças existentes e confirma categoria, tecido, estado e medidas físicas.',
      addGarment: 'Adicionar Nova Peça',
      emptyTitle: 'O teu guarda-roupa digital está vazio',
      emptyDesc: 'Adiciona 3 ou mais peças que desejas transformar ou carrega o conjunto completo de demonstração (ganga, saia preta, camisa branca e camisola vermelha).',
      loadUatPack: 'Carregar Conjunto de 4 Peças',
      missingMeasurementsAlert: 'Medidas físicas em falta — confirma em centímetros para melhorar a precisão do corte.',
      aiAnalyzeBtn: 'Analisar Fotografias com IA',
      aiAnalyzing: 'A analisar fotografias e construção...',
      commercialSizeWarning: 'O tamanho comercial (XS–XL) serve apenas como referência inicial e nunca substitui medições físicas em cm.',
      saveGarment: 'Guardar Peça no Guarda-Roupa',
      photosLabel: 'Fotografias da Peça (Frente, Costas, Tecido, Costuras)',
      uploadPhoto: 'Carregar Fotografia',
      basicInfo: 'Informação Básica',
      fabricInfo: 'Caracterização do Tecido',
      measurementsInfo: 'Medidas Físicas (cm)',
      deleteGarment: 'Eliminar Peça',
      openRecovery: 'Abrir Recuperação Têxtil',
    },
    materials: {
      title: 'Os Meus Materiais & Motor de Recuperação',
      subtitle: 'Decomposição conservadora por painel real (pernas, mangas, frentes, costas) e biblioteca de sobras sem dupla contagem.',
      recoveryTab: 'Motor de Recuperação Têxtil',
      libraryTab: 'A Minha Biblioteca de Materiais',
      originalArea: 'Dimensão Original Bruta',
      estimatedRecoverable: 'Recuperável Estimado',
      confirmedRecovered: 'Recuperado Confirmado',
      usableCutting: 'Área Útil de Corte',
      confirmDisassembly: 'Confirmar Desmontagem e Adicionar à Biblioteca',
      disassemblyConfirmed: 'Desmontagem confirmada na Biblioteca',
      editDimensions: 'Editar Medidas (cm)',
      totalArea: 'Área Total',
      reservedArea: 'Reservado',
      consumedArea: 'Consumido',
      remainingArea: 'Disponível',
      emptyLibrary: 'Ainda não confirmaste painéis desmontados. Confirma a desmontagem de uma peça no separador de Recuperação Têxtil.',
    },
    designer: {
      title: 'Designer de Moda IA — Criação Multipeça',
      subtitle: 'Seleciona as tuas peças existentes, define a estética e gera pelo menos três conceitos originais fiéis aos teus materiais reais.',
      stepGarments: '01. Seleciona Peças do Guarda-Roupa',
      stepBrief: '02. Cria a Tua Nova Peça',
      stepStyles: '03. Estética e Preferências de Corte',
      dreamLabel: 'Descreve a tua peça de sonho',
      dreamPlaceholder:
        'Ex.: Quero um vestido de noite sofisticado de estilo rock feito com a minha saia preta, calças de ganga e camisa branca. Quero um desenho assimétrico, cintura marcada e texturas contrastantes.',
      generateBtn: 'Gerar 3 Conceitos com IA',
      generating: 'A analisar tecidos e a criar propostas...',
      refinePlaceholder: 'Ex.: Torna o vestido mais curto, usa mais ganga ou aplica a camisola vermelha apenas em detalhes...',
      refineBtn: 'Refinar Conceito',
      refining: 'A refinar desenho e alocação têxtil...',
      saveProject: 'Guardar Projeto',
      projectSaved: 'Projeto guardado em As Minhas Criações',
      compareMode: 'Comparar Conceitos',
      sendToPatterns: 'Validar Moldes e Corte',
      sendToCost: 'Calcular Custos',
      separationNotice:
        'Separação obrigatória: os conceitos gerados começam como Inspiração Criativa / Conceito Técnico Preliminar e só obtêm validação após cálculo geométrico no Otimizador de Tecido.',
      views: { front: 'Vista Frontal', back: 'Vista Traseira', side: 'Perfil', swatches: 'Alocação Têxtil' },
    },
    patterns: {
      title: 'Moldes Técnicos & Otimizador Inteligente de Tecido',
      subtitle: 'Cálculo geométrico real de encaixe 2D sobre painéis recuperados, relatório de exequibilidade e ficha técnica imprimível.',
      runOptimizer: 'Recalcular Encaixe Geométrico',
      feasibilityTitle: 'Relatório de Exequibilidade da Peça',
      cuttingLayoutTitle: 'Plano de Corte Otimizado (Encaixe 2D Real)',
      patternInventoryTitle: 'Inventário de Peças de Molde',
      sewingSequenceTitle: 'Sequência de Corte e Costura',
      bodyMeasurementsTitle: 'Medidas Corporais vs. Medidas da Peça',
      bodyVsGarmentNotice:
        'As medidas corporais são distintas das medidas finais do molde, que incluem folgas de vestibilidade e margens de costura (1,5 cm).',
      printPatternSheet: 'Imprimir Ficha Técnica / Moldes',
      unplacedTitle: 'Peças sem Encaixe nos Painéis Atuais',
      alternativesTitle: 'Alternativas Recomendadas para os Materiais Disponíveis',
      noProjectSelected: 'Seleciona ou cria primeiro um projeto no Designer de Moda IA.',
    },
    cost: {
      title: 'Estimativa de Custos da Peça',
      subtitle: 'Cálculo transparente e configurável para confeção própria ou produção profissional em ateliê.',
      optionA: 'Opção A · Fazer em Casa (DIY)',
      optionB: 'Opção B · Produção em Ateliê Profissional',
      recoveredMaterials: 'Materiais recuperados (teu guarda-roupa)',
      additionalFabric: 'Tecido complementar',
      accessories: 'Forro, linhas, fechos e acessórios',
      labor: 'Mão-de-obra especializada',
      productionService: 'Serviço técnico de ateliê',
      delivery: 'Envio e recolha',
      platformFee: 'Comissão da plataforma',
      taxes: 'IVA aplicável',
      estimatedTotal: 'Total Estimado',
      assumptionsTitle: 'Pressupostos de Cálculo Configuráveis',
      priceStageNotice: 'Cálculo ilustrativo — não constitui preço fixo nem orçamento vinculativo até confirmação pelo ateliê.',
      requestAtelierQuote: 'Pedir Orçamento a Ateliê',
      sustainabilityTitle: 'Relatório de Sustentabilidade e Circularidade',
    },
    atelier: {
      title: 'Serviços de Ateliê & Produção Profissional',
      subtitle: 'Conecta o teu dossier técnico a costureiros e ateliês parceiros para receber orçamentos e acompanhar a confeção.',
      requestQuoteBtn: 'Solicitar Orçamento',
      exportPackageBtn: 'Exportar Dossier do Projeto (JSON)',
      quotationsTitle: 'Os Meus Orçamentos',
      approveQuote: 'Aprovar Orçamento e Criar Encomenda',
      ordersTitle: 'Acompanhamento de Encomendas',
      paymentNotice:
        'Integração de pagamentos preparada para fornecedor externo certificado (Stripe). Nenhum dado de cartão é armazenado no Firestore.',
      reserveMaterials: 'Reservar Materiais na Biblioteca',
      confirmConsumption: 'Confirmar Consumo Físico',
    },
    creations: {
      title: 'As Minhas Criações',
      subtitle: 'Histórico completo dos teus projetos de upcycling, versões comparadas e impacto circular.',
      emptyTitle: 'Ainda não tens criações guardadas',
      emptyDesc: 'Cria a tua primeira proposta no Designer de Moda IA e guarda-a aqui para reabrir, validar e orçamentar.',
      openInDesigner: 'Editar no Designer',
      openInPatterns: 'Moldes e Corte',
      openInCost: 'Custos',
      exportDossier: 'Exportar Dossier',
    },
    account: {
      title: 'A Minha Conta & Privacidade (RGPD)',
      profileSection: 'Perfil e Medidas Corporais',
      gdprSection: 'Proteção de Dados Pessoais (RGPD)',
      exportMyData: 'Exportar Todos os Meus Dados (JSON)',
      deleteMyData: 'Apagar Dados Pessoais da Sessão',
      creditsSection: 'Créditos de IA e Histórico',
      plansSection: 'Planos de Subscrição (Arquitetura Comercial)',
      notificationsSection: 'Centro de Notificações',
    },
    admin: {
      title: 'Painel de Administração Comercial',
      subtitle: 'Gestão protegida de parâmetros comerciais, taxas, créditos IA, ateliês parceiros e encomendas.',
      accessDenied: 'Acesso restrito a administradores autorizados.',
      pricingConfig: 'Parâmetros Comerciais e Fiscais',
      saveConfig: 'Guardar Configuração Global',
      partnersManagement: 'Ateliês Parceiros',
      revenueOverview: 'Resumo Operacional e Comissões',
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
      corset: 'Espartilho / Corpete',
      other: 'Outra Peça',
    },
    targetCategories: {
      dress: 'Vestido',
      skirt: 'Saia',
      jacket: 'Casaco',
      coat: 'Sobretudo',
      trousers: 'Calças',
      top: 'Top',
      shirt: 'Camisa',
      corset: 'Corpete / Espartilho',
      two_piece: 'Conjunto de Duas Peças',
      custom: 'Criação Personalizada',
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
      ai_estimated: 'Estimado por IA',
      user_confirmed: 'Confirmado pelo utilizador',
      physically_measured: 'Medido fisicamente',
    },
    validationStages: {
      creative_inspiration: 'Inspiração Criativa',
      preliminary_technical: 'Conceito Técnico Preliminar',
      technically_evaluated: 'Tecnicamente Avaliado',
      production_ready: 'Pronto para Produção',
    },
    feasibilityStatuses: {
      FEASIBLE: 'EXEQUÍVEL',
      FEASIBLE_WITH_ADDITIONAL_MATERIALS: 'EXEQUÍVEL COM MATERIAIS ADICIONAIS',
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
      selectAll: 'Selecionar Todas',
      search: 'Pesquisar',
    },
  },
  en: {
    brand: 'ATELIER REVERIE',
    brandSubtitle: 'AI Textile Upcycling & Circular Fashion Engineering Studio',
    landing: {
      navProcess: 'Journey',
      navAtelier: 'Transformation',
      navEngineering: 'Engineering',
      navCommercial: 'Ateliers',
      ctaEnterStudio: 'Enter Studio',
      ctaStartFree: 'Launch Studio',
      ctaExploreDemo: 'Explore Demo Mode',
      heroKicker: 'Circular Fashion · Textile Engineering · AI-Assisted Couture',
      heroTitle: 'Your old clothes. Your imagination. A completely new creation.',
      heroSubtitle:
        'Transform existing garments into original, physically manufacturable fashion. From multi-panel textile recovery to 2D cutting optimization, technical patterns, and transparent production costing.',
      journeyTitle: 'From wardrobe to professional tailoring in six stages',
      journeySteps: [
        { step: '01', title: 'Upload', desc: 'Photograph 3, 4 or more existing garments including seams, fabric close-ups, and fastenings.' },
        { step: '02', title: 'Analyze', desc: 'AI inspects silhouette, weave, structural panels, and requests missing physical measurements.' },
        { step: '03', title: 'Recover', desc: 'Our textile engine decomposes each garment into real panels and computes usable cutting area.' },
        { step: '04', title: 'Design', desc: 'Generate multiple original concepts faithful to the exact fabrics, textures, and colors you own.' },
        { step: '05', title: 'Optimize', desc: 'Independent technical validation with real 2D cutting nesting and an honest feasibility report.' },
        { step: '06', title: 'Create', desc: 'Export technical patterns, review itemized costs, sew it yourself, or commission a partner atelier.' },
      ],
      showcaseKicker: 'Studio Case · 4 Reclaimed Garments',
      showcaseTitle: 'From four unworn pieces to an original rock evening dress',
      showcaseDesc:
        'Indigo denim jeans, pleated matte black skirt, crisp white cotton shirt, and crimson merino sweater decomposed panel by panel into a technically validated couture silhouette.',
      sourceGarmentsLabel: 'Analyzed Source Garments',
      resultGarmentLabel: 'Studio-Validated Creation',
      pillarsTitle: 'We do not just generate images. We engineer manufacturable garments.',
      pillars: [
        {
          title: 'Textile Recovery Engine',
          desc: 'Every garment is decomposed into authentic construction panels (legs, sleeves, bodice, waistband) deducting seam allowances, grain lines, and damage.',
        },
        {
          title: 'Separate Technical Validation',
          desc: 'Creative ideation and garment engineering remain strictly separated. No visual concept receives production-ready status without geometric verification.',
        },
        {
          title: 'Transparent Costing & Ateliers',
          desc: 'Compare DIY sewing against professional tailoring estimates with configurable assumptions and clear separation between estimates and confirmed quotes.',
        },
      ],
      footerNote: '© 2026 Atelier Reverie · Digital Circular Fashion Studio · EU GDPR Ready',
      gdprLink: 'Privacy & GDPR',
    },
    auth: {
      signInTitle: 'Sign in to your Private Studio',
      signInSubtitle: 'Persist your digital wardrobe, recovered fabric library, patterns, and atelier orders in Firebase.',
      continueWithGoogle: 'Continue with Google',
      continueDemoMode: 'Explore Studio in Demo Mode',
      signOut: 'Sign Out',
      previewBanner: 'Local preview mode — sign in with Google to save projects permanently to Firebase Firestore.',
      cloudSynced: 'Synced with Firebase',
      passwordRecoveryNote: 'Secure Google account authentication managed by Firebase Authentication.',
    },
    nav: {
      dashboard: 'Dashboard',
      wardrobe: 'My Wardrobe',
      add_garment: 'Add Garment',
      materials: 'My Materials',
      designer: 'AI Fashion Designer',
      creations: 'My Creations',
      patterns: 'Technical Patterns',
      cost_estimator: 'Cost Estimator',
      atelier: 'Atelier Services',
      orders: 'Orders',
      account: 'My Account',
      settings: 'Settings',
      admin: 'Administration',
    },
    dashboard: {
      welcome: 'Welcome to your Circular Studio',
      subtitle: 'Manage your textile inventory, validate upcycling designs, and track tailoring production.',
      loadStarterWardrobe: 'Load 4 Demo Garments',
      starterLoaded: 'Demo wardrobe loaded with 4 garments',
      kpiGarments: 'Registered Garments',
      kpiRecoverable: 'Usable Recoverable Fabric',
      kpiProjects: 'Design Projects',
      kpiRemaining: 'Remaining Inventory',
      kpiCredits: 'Available AI Credits',
      recentActivity: 'Recent Activity',
      noActivity: 'No activity recorded yet. Start by adding garments to your digital wardrobe.',
      quickActions: 'Quick Actions',
    },
    wardrobe: {
      title: 'My Wardrobe',
      subtitle: 'Upload photographs of existing garments and confirm category, fabric properties, condition, and physical measurements.',
      addGarment: 'Add New Garment',
      emptyTitle: 'Your digital wardrobe is empty',
      emptyDesc: 'Add 3 or more garments you want to transform, or load the 4-garment acceptance suite (denim jeans, black skirt, white cotton shirt, and red sweater).',
      loadUatPack: 'Load 4-Garment Suite',
      missingMeasurementsAlert: 'Missing physical measurements — confirm in centimeters to refine cutting accuracy.',
      aiAnalyzeBtn: 'Analyze Photos with AI',
      aiAnalyzing: 'Analyzing photographs and construction...',
      commercialSizeWarning: 'Commercial size (XS–XL) is only a preliminary estimate and is never treated as an exact fabric measurement.',
      saveGarment: 'Save Garment to Wardrobe',
      photosLabel: 'Garment Photographs (Front, Back, Fabric, Seams)',
      uploadPhoto: 'Upload Photograph',
      basicInfo: 'Basic Garment Information',
      fabricInfo: 'Fabric Characterization',
      measurementsInfo: 'Physical Measurements (cm)',
      deleteGarment: 'Delete Garment',
      openRecovery: 'Open Textile Recovery',
    },
    materials: {
      title: 'My Materials & Textile Recovery Engine',
      subtitle: 'Conservative per-panel disassembly modeling and leftover material library without double-counting.',
      recoveryTab: 'Textile Recovery Engine',
      libraryTab: 'My Material Library',
      originalArea: 'Original Gross Area',
      estimatedRecoverable: 'Estimated Recoverable',
      confirmedRecovered: 'Confirmed Recovered',
      usableCutting: 'Usable Cutting Area',
      confirmDisassembly: 'Confirm Disassembly & Add to Library',
      disassemblyConfirmed: 'Disassembly confirmed in Library',
      editDimensions: 'Edit Dimensions (cm)',
      totalArea: 'Total Area',
      reservedArea: 'Reserved',
      consumedArea: 'Consumed',
      remainingArea: 'Remaining',
      emptyLibrary: 'No confirmed disassembled panels yet. Confirm disassembly for a garment under the Textile Recovery tab.',
    },
    designer: {
      title: 'AI Fashion Designer — Multi-Garment Creation',
      subtitle: 'Select existing garments, define your aesthetic brief, and generate at least three original concepts grounded in your real fabrics.',
      stepGarments: '01. Select Wardrobe Garments',
      stepBrief: '02. Create Your New Garment',
      stepStyles: '03. Style & Construction Preferences',
      dreamLabel: 'Describe your dream garment',
      dreamPlaceholder:
        'E.g. I want a sophisticated rock-style evening dress made from my black skirt, denim jeans, and white shirt. I want an asymmetrical design, fitted waist, and contrasting textures.',
      generateBtn: 'Generate 3 Concepts with AI',
      generating: 'Analyzing fabrics and designing concepts...',
      refinePlaceholder: 'E.g. Make the dress shorter, use more denim, or use the red sweater only for trim details...',
      refineBtn: 'Refine Concept',
      refining: 'Refining concept and fabric allocation...',
      saveProject: 'Save Project',
      projectSaved: 'Project saved to My Creations',
      compareMode: 'Compare Concepts',
      sendToPatterns: 'Validate Patterns & Layout',
      sendToCost: 'Estimate Costs',
      separationNotice:
        'Strict separation: generated concepts start as Creative Inspiration / Preliminary Technical Concepts and only receive technical validation after geometric cutting optimization.',
      views: { front: 'Front View', back: 'Back View', side: 'Side Profile', swatches: 'Fabric Allocation' },
    },
    patterns: {
      title: 'Technical Patterns & Smart Fabric Optimizer',
      subtitle: 'Real 2D geometric nesting on recovered textile panels, feasibility diagnostics, and printable technical pattern sheet.',
      runOptimizer: 'Recalculate 2D Cutting Layout',
      feasibilityTitle: 'Garment Feasibility Report',
      cuttingLayoutTitle: 'Optimized Cutting Layout (Real 2D Nesting)',
      patternInventoryTitle: 'Pattern Piece Inventory',
      sewingSequenceTitle: 'Cutting & Sewing Sequence',
      bodyMeasurementsTitle: 'Body Measurements vs. Garment Measurements',
      bodyVsGarmentNotice:
        'Body measurements are kept distinct from finished garment pattern measurements, which add wearing ease and 1.5 cm seam allowances.',
      printPatternSheet: 'Print Technical Pattern Sheet',
      unplacedTitle: 'Unplaced Pattern Pieces',
      alternativesTitle: 'Recommended Alternative Designs for Available Fabrics',
      noProjectSelected: 'Select or generate a project in the AI Fashion Designer first.',
    },
    cost: {
      title: 'My Garment Cost Estimator',
      subtitle: 'Transparent, configurable cost breakdown comparing DIY sewing with professional atelier production.',
      optionA: 'Option A · Make It Yourself (DIY)',
      optionB: 'Option B · Professional Atelier Production',
      recoveredMaterials: 'Recovered materials (your wardrobe)',
      additionalFabric: 'Additional fabric',
      accessories: 'Lining, thread, zippers & accessories',
      labor: 'Specialized tailoring labor',
      productionService: 'Atelier technical service fee',
      delivery: 'Collection & delivery',
      platformFee: 'Platform service fee',
      taxes: 'Applicable VAT / Taxes',
      estimatedTotal: 'Estimated Total',
      assumptionsTitle: 'Configurable Pricing Assumptions',
      priceStageNotice: 'Illustrative estimate only — not a fixed price until confirmed via professional atelier quotation.',
      requestAtelierQuote: 'Request Atelier Quotation',
      sustainabilityTitle: 'Sustainability & Circular Fashion Report',
    },
    atelier: {
      title: 'Atelier Services & Production Marketplace',
      subtitle: 'Export your validated technical dossier to partner tailors and ateliers to compare quotations and track production.',
      requestQuoteBtn: 'Request Quotation',
      exportPackageBtn: 'Export Project Package (JSON)',
      quotationsTitle: 'My Quotations',
      approveQuote: 'Approve Quotation & Place Order',
      ordersTitle: 'Production Order Tracking',
      paymentNotice:
        'Payment integration is structured for certified external payment providers (Stripe). Sensitive card details are never stored in Firestore.',
      reserveMaterials: 'Reserve Materials in Library',
      confirmConsumption: 'Confirm Physical Consumption',
    },
    creations: {
      title: 'My Creations',
      subtitle: 'Complete persistent history of your upcycling projects, concept versions, and circular impact.',
      emptyTitle: 'No saved creations yet',
      emptyDesc: 'Generate your first design in AI Fashion Designer and save it here to revisit, validate, and cost.',
      openInDesigner: 'Edit in Designer',
      openInPatterns: 'Patterns & Layout',
      openInCost: 'Costing',
      exportDossier: 'Export Dossier',
    },
    account: {
      title: 'My Account & Privacy (GDPR)',
      profileSection: 'Profile & Body Measurements',
      gdprSection: 'Personal Data Protection (GDPR)',
      exportMyData: 'Export All Personal Data (JSON)',
      deleteMyData: 'Clear Session Personal Data',
      creditsSection: 'AI Credits & Ledger',
      plansSection: 'Subscription Plans (Commercial Architecture)',
      notificationsSection: 'Notifications Center',
    },
    admin: {
      title: 'Commercial Administration Panel',
      subtitle: 'Protected console for pricing assumptions, VAT/commissions, AI credits, partner ateliers, and orders.',
      accessDenied: 'Restricted to authorized administrators.',
      pricingConfig: 'Commercial & Tax Defaults',
      saveConfig: 'Save Platform Configuration',
      partnersManagement: 'Partner Ateliers',
      revenueOverview: 'Operational & Commission Summary',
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
      other: 'Other Garment',
    },
    targetCategories: {
      dress: 'Dress',
      skirt: 'Skirt',
      jacket: 'Jacket',
      coat: 'Coat',
      trousers: 'Trousers',
      top: 'Top',
      shirt: 'Shirt',
      corset: 'Corset',
      two_piece: 'Two-Piece Outfit',
      custom: 'Custom Creation',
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
      ai_estimated: 'AI-estimated',
      user_confirmed: 'User-confirmed',
      physically_measured: 'Physically measured',
    },
    validationStages: {
      creative_inspiration: 'Creative Inspiration',
      preliminary_technical: 'Preliminary Technical Concept',
      technically_evaluated: 'Technically Evaluated',
      production_ready: 'Production-Ready',
    },
    feasibilityStatuses: {
      FEASIBLE: 'FEASIBLE',
      FEASIBLE_WITH_ADDITIONAL_MATERIALS: 'FEASIBLE WITH ADDITIONAL MATERIALS',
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
      selectAll: 'Select All',
      search: 'Search',
    },
  },
};
