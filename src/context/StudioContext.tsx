import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  googleProvider,
} from '../lib/firebase';
import {
  deleteGarmentDoc,
  deleteProjectDoc,
  fetchMaterialInventory,
  fetchUserGarments,
  fetchUserNotifications,
  fetchUserOrders,
  fetchUserProjects,
  fetchUserQuotations,
  loadPlatformConfig,
  loadUserProfile,
  saveGarmentDoc,
  saveMaterialInventoryDoc,
  saveNotificationDoc,
  saveOrderDoc,
  savePlatformConfigDoc,
  saveProjectDoc,
  saveQuotationDoc,
  saveUserProfile,
} from '../lib/firestoreStore';
import type {
  BodyMeasurements,
  CreditTransaction,
  DesignProject,
  Garment,
  Language,
  MaterialInventoryItem,
  NotificationItem,
  Order,
  PartnerAtelier,
  PlatformConfig,
  Quotation,
  RecoveredPanel,
  StudioSection,
  UserProfile,
} from '../types/studio';
import {
  buildUatStarterGarments,
  DEFAULT_BODY_MEASUREMENTS,
  DEFAULT_PLATFORM_CONFIG,
  PARTNER_ATELIERS,
} from '../data/seedStudio';
import {
  calculatePanelUsableArea,
  consumeReservedInventory,
  createInventoryFromGarment,
  reserveMaterialInventory,
  summarizeGarmentRecovery,
} from '../engine/textileRecovery';
import { TRANSLATIONS } from '../i18n/translations';

interface StudioContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (typeof TRANSLATIONS)['pt-PT'];
  authReady: boolean;
  firebaseUser: User | null;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  syncingCloud: boolean;
  activeSection: StudioSection;
  setActiveSection: (s: StudioSection) => void;
  profile: UserProfile;
  garments: Garment[];
  inventory: MaterialInventoryItem[];
  projects: DesignProject[];
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProject: DesignProject | null;
  quotations: Quotation[];
  orders: Order[];
  notifications: NotificationItem[];
  creditTransactions: CreditTransaction[];
  partnerAteliers: PartnerAtelier[];
  platformConfig: PlatformConfig;
  toast: { type: 'info' | 'success' | 'warning'; text: string } | null;
  clearToast: () => void;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  signOutUser: () => Promise<void>;
  loadUatStarterSuite: () => Promise<void>;
  upsertGarment: (garment: Garment) => Promise<void>;
  removeGarment: (garmentId: string) => Promise<void>;
  updateGarmentPanel: (garmentId: string, panelId: string, updates: Partial<RecoveredPanel>) => Promise<void>;
  confirmGarmentDisassembly: (garmentId: string) => Promise<void>;
  saveProject: (project: DesignProject) => Promise<void>;
  removeProject: (projectId: string) => Promise<void>;
  toggleFavoriteProject: (projectId: string) => Promise<void>;
  reserveMaterialsForProject: (projectId: string) => Promise<void>;
  consumeMaterialsForProject: (projectId: string) => Promise<void>;
  requestQuotation: (params: {
    project: DesignProject;
    atelier: PartnerAtelier;
    estimatedTotalEur: number;
    notes: string;
  }) => Promise<void>;
  approveQuotation: (quotationId: string) => Promise<void>;
  advanceOrderStatus: (orderId: string, nextStatus: Order['productionStatus']) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  updateBodyMeasurements: (measurements: BodyMeasurements) => Promise<void>;
  updatePlatformConfig: (config: PlatformConfig) => Promise<void>;
  spendAiCredits: (amount: number, reason: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  exportPersonalData: () => void;
  clearPersonalData: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const DEMO_PROFILE: UserProfile = {
  uid: 'demo-atelier-guest',
  email: 'convidada@atelierreverie.pt',
  displayName: 'Convidada Atelier',
  preferredLanguage: 'pt-PT',
  role: 'admin', // Allows full exploration of Admin console in Demo Preview Mode
  aiCredits: 25,
  planId: 'free',
  gdprConsent: true,
  gdprConsentAt: new Date().toISOString(),
  bodyMeasurements: DEFAULT_BODY_MEASUREMENTS,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('pt-PT');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [activeSection, setActiveSection] = useState<StudioSection>('dashboard');

  const [profile, setProfile] = useState<UserProfile>(DEMO_PROFILE);
  const [garments, setGarments] = useState<Garment[]>([]);
  const [inventory, setInventory] = useState<MaterialInventoryItem[]>([]);
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>([
    {
      id: 'tx-welcome',
      ownerId: 'demo-atelier-guest',
      amount: 25,
      reason: 'Créditos iniciais de boas-vindas do estúdio',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'warning'; text: string } | null>(null);

  const showToast = useCallback((type: 'info' | 'success' | 'warning', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
  }, []);

  const pushNotification = useCallback(
    async (type: NotificationItem['type'], title: string, message: string, ownerUid?: string) => {
      const uid = ownerUid || firebaseUser?.uid || profile.uid;
      const item: NotificationItem = {
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerId: uid,
        type,
        title,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [item, ...prev].slice(0, 30));
      if (firebaseUser) {
        try {
          await saveNotificationDoc(item);
        } catch (err) {
          console.error('Notification write failed:', err);
        }
      }
    },
    [firebaseUser, profile.uid],
  );

  // Firebase Auth listener + initial Cloud Firestore hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        return;
      }

      setIsDemoMode(false);
      setSyncingCloud(true);
      try {
        const isBootstrappedAdmin =
          Boolean(user.emailVerified) && user.email === BOOTSTRAPPED_ADMIN_EMAIL;

        let loadedProfile = await loadUserProfile(user.uid);
        if (!loadedProfile) {
          const now = new Date().toISOString();
          loadedProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Atelier Member',
            photoURL: user.photoURL || undefined,
            preferredLanguage: language,
            role: isBootstrappedAdmin ? 'admin' : 'customer',
            aiCredits: 25,
            planId: 'free',
            gdprConsent: true,
            gdprConsentAt: now,
            bodyMeasurements: DEFAULT_BODY_MEASUREMENTS,
            createdAt: now,
            updatedAt: now,
          };
          await saveUserProfile(loadedProfile, true);
        }
        setProfile(loadedProfile);
        if (loadedProfile.preferredLanguage) {
          setLanguageState(loadedProfile.preferredLanguage);
        }

        const [
          cloudGarments,
          cloudInventory,
          cloudProjects,
          cloudQuotations,
          cloudOrders,
          cloudNotifications,
          cloudConfig,
        ] = await Promise.all([
          fetchUserGarments(user.uid),
          fetchMaterialInventory(user.uid),
          fetchUserProjects(user.uid),
          fetchUserQuotations(user.uid),
          fetchUserOrders(user.uid),
          fetchUserNotifications(user.uid),
          loadPlatformConfig(),
        ]);

        setGarments(cloudGarments);
        setInventory(cloudInventory);
        setProjects(cloudProjects);
        if (cloudProjects.length > 0) {
          setActiveProjectId(cloudProjects[0].id);
        }
        setQuotations(cloudQuotations);
        setOrders(cloudOrders);
        setNotifications(cloudNotifications);
        if (cloudConfig) {
          setPlatformConfig(cloudConfig);
        }
      } catch (error) {
        console.error('Error hydrating Firebase workspace:', error);
        showToast(
          'warning',
          language === 'en'
            ? 'Could not fully sync with Firebase Firestore. Please check your connection or rules.'
            : 'Não foi possível sincronizar totalmente com o Firebase Firestore. Verifique a ligação ou permissões.',
        );
      } finally {
        setSyncingCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveSection('dashboard');
      showToast(
        'success',
        language === 'en' ? 'Signed in to Firebase Atelier.' : 'Sessão iniciada no Atelier Firebase.',
      );
    } catch (error: any) {
      showToast(
        'warning',
        error?.message ||
          (language === 'en' ? 'Google sign-in was cancelled.' : 'O início de sessão com Google foi cancelado.'),
      );
    }
  }, [language, showToast]);

  const enterDemoMode = useCallback(() => {
    setIsDemoMode(true);
    setActiveSection('dashboard');
  }, []);

  const signOutUser = useCallback(async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setGarments([]);
    setInventory([]);
    setProjects([]);
    setActiveProjectId(null);
    setQuotations([]);
    setOrders([]);
    setNotifications([]);
    setProfile(DEMO_PROFILE);
  }, [firebaseUser]);

  const loadUatStarterSuite = useCallback(async () => {
    const ownerId = firebaseUser?.uid || profile.uid;
    const starter = buildUatStarterGarments(ownerId, language);
    setGarments((prev) => {
      const existingIds = new Set(prev.map((g) => g.id));
      const merged = [...prev, ...starter.filter((g) => !existingIds.has(g.id))];
      return merged;
    });

    if (firebaseUser) {
      try {
        await Promise.all(starter.map((g) => saveGarmentDoc(g)));
      } catch (error) {
        console.error('Failed persisting starter garments:', error);
        showToast(
          'warning',
          language === 'en'
            ? 'Error saving starter garments to Firebase.'
            : 'Erro ao guardar as peças iniciais no Firebase.',
        );
        return;
      }
    }

    await pushNotification(
      'success',
      language === 'en' ? '4 garments added to My Wardrobe' : '4 peças adicionadas ao Guarda-Roupa',
      language === 'en'
        ? 'Denim jeans, black skirt, white cotton shirt, and red sweater are ready for textile recovery and AI design.'
        : 'Calças de ganga, saia preta, camisa branca e camisola vermelha prontas para recuperação têxtil e design IA.',
      ownerId,
    );
    showToast(
      'success',
      language === 'en'
        ? '4 demo garments loaded into My Wardrobe.'
        : '4 peças de demonstração carregadas em O Meu Guarda-Roupa.',
    );
  }, [firebaseUser, language, profile.uid, pushNotification, showToast]);

  const upsertGarment = useCallback(
    async (garment: Garment) => {
      const ownerId = firebaseUser?.uid || profile.uid;
      const summary = summarizeGarmentRecovery(garment.recoveredPanels);
      const next: Garment = {
        ...garment,
        ownerId,
        ...summary,
        updatedAt: new Date().toISOString(),
      };

      if (firebaseUser) {
        await saveGarmentDoc(next);
      }

      setGarments((prev) => {
        const exists = prev.some((g) => g.id === next.id);
        return exists ? prev.map((g) => (g.id === next.id ? next : g)) : [next, ...prev];
      });

      await pushNotification(
        'success',
        language === 'en' ? 'Garment saved' : 'Peça guardada',
        language === 'en'
          ? `"${next.name}" has been updated in your wardrobe.`
          : `"${next.name}" foi atualizada no teu guarda-roupa.`,
      );
      showToast(
        'success',
        firebaseUser
          ? language === 'en'
            ? `"${next.name}" saved to Firebase.`
            : `"${next.name}" guardada no Firebase.`
          : language === 'en'
            ? `"${next.name}" saved in session preview.`
            : `"${next.name}" guardada na pré-visualização da sessão.`,
      );
    },
    [firebaseUser, language, profile.uid, pushNotification, showToast],
  );

  const removeGarment = useCallback(
    async (garmentId: string) => {
      if (firebaseUser) {
        await deleteGarmentDoc(garmentId);
      }
      setGarments((prev) => prev.filter((g) => g.id !== garmentId));
      setInventory((prev) => prev.filter((i) => i.garmentId !== garmentId));
      showToast(
        'info',
        language === 'en' ? 'Garment removed from wardrobe.' : 'Peça eliminada do guarda-roupa.',
      );
    },
    [firebaseUser, language, showToast],
  );

  const updateGarmentPanel = useCallback(
    async (garmentId: string, panelId: string, updates: Partial<RecoveredPanel>) => {
      const target = garments.find((g) => g.id === garmentId);
      if (!target) return;

      const updatedPanels = target.recoveredPanels.map((panel) => {
        if (panel.id !== panelId) return panel;
        const lengthCm = updates.lengthCm ?? panel.lengthCm;
        const widthCm = updates.widthCm ?? panel.widthCm;
        const shape = updates.shape ?? panel.shape;
        const damagePercent = updates.damagePercent ?? panel.damagePercent;
        const { grossAreaCm2, usableAreaCm2 } = calculatePanelUsableArea(
          lengthCm,
          widthCm,
          shape,
          damagePercent,
        );
        return {
          ...panel,
          ...updates,
          lengthCm,
          widthCm,
          shape,
          damagePercent,
          grossAreaCm2,
          usableAreaCm2,
          provenance: updates.provenance ?? 'physically_measured',
        };
      });

      const summary = summarizeGarmentRecovery(updatedPanels);
      const updatedGarment: Garment = {
        ...target,
        recoveredPanels: updatedPanels,
        ...summary,
        updatedAt: new Date().toISOString(),
      };

      if (firebaseUser) {
        await saveGarmentDoc(updatedGarment);
      }
      setGarments((prev) => prev.map((g) => (g.id === garmentId ? updatedGarment : g)));
      showToast(
        'success',
        language === 'en' ? 'Panel dimensions updated.' : 'Dimensões do painel atualizadas.',
      );
    },
    [firebaseUser, garments, language, showToast],
  );

  const confirmGarmentDisassembly = useCallback(
    async (garmentId: string) => {
      const target = garments.find((g) => g.id === garmentId);
      if (!target) return;

      const now = new Date().toISOString();
      const confirmedPanels = target.recoveredPanels.map((p) => ({
        ...p,
        confirmedDisassembled: true,
        provenance: p.provenance === 'ai_estimated' ? ('user_confirmed' as const) : p.provenance,
      }));
      const summary = summarizeGarmentRecovery(confirmedPanels);
      const updatedGarment: Garment = {
        ...target,
        recoveredPanels: confirmedPanels,
        ...summary,
        disassemblyConfirmed: true,
        updatedAt: now,
      };

      const ownerId = firebaseUser?.uid || profile.uid;
      const newItems = createInventoryFromGarment(updatedGarment, ownerId, now);

      if (firebaseUser) {
        await saveGarmentDoc(updatedGarment);
        await Promise.all(newItems.map((it) => saveMaterialInventoryDoc(it)));
      }

      setGarments((prev) => prev.map((g) => (g.id === garmentId ? updatedGarment : g)));
      setInventory((prev) => {
        const filtered = prev.filter((item) => item.garmentId !== garmentId);
        return [...newItems, ...filtered];
      });

      await pushNotification(
        'success',
        language === 'en' ? 'Recovered panels added to Material Library' : 'Painéis adicionados à Biblioteca de Materiais',
        language === 'en'
          ? `${newItems.length} usable panels from "${target.name}" are now tracked in your inventory.`
          : `${newItems.length} painéis úteis de "${target.name}" foram registados no teu inventário.`,
      );
      showToast(
        'success',
        language === 'en'
          ? 'Disassembly confirmed and added to Material Library.'
          : 'Desmontagem confirmada e adicionada à Biblioteca de Materiais.',
      );
    },
    [firebaseUser, garments, language, profile.uid, pushNotification, showToast],
  );

  const saveProject = useCallback(
    async (project: DesignProject) => {
      const ownerId = firebaseUser?.uid || profile.uid;
      const next: DesignProject = {
        ...project,
        ownerId,
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await saveProjectDoc(next);
      }
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === next.id);
        return exists ? prev.map((p) => (p.id === next.id ? next : p)) : [next, ...prev];
      });
      setActiveProjectId(next.id);
      showToast(
        'success',
        firebaseUser
          ? language === 'en'
            ? `Project "${next.title}" saved to Firebase.`
            : `Projeto "${next.title}" guardado no Firebase.`
          : language === 'en'
            ? `Project "${next.title}" saved in preview session.`
            : `Projeto "${next.title}" guardado na sessão de demonstração.`,
      );
    },
    [firebaseUser, language, profile.uid, showToast],
  );

  const removeProject = useCallback(
    async (projectId: string) => {
      if (firebaseUser) {
        await deleteProjectDoc(projectId);
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
      }
    },
    [activeProjectId, firebaseUser],
  );

  const toggleFavoriteProject = useCallback(
    async (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      await saveProject({ ...target, isFavorite: !target.isFavorite });
    },
    [projects, saveProject],
  );

  const reserveMaterialsForProject = useCallback(
    async (projectId: string) => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj || proj.materialsReserved) return;
      const now = new Date().toISOString();
      const layoutMap = new Map<string, number>();
      for (const l of proj.feasibilityReport?.panelLayouts ?? []) {
        if (l.usedAreaCm2 > 0) {
          layoutMap.set(l.panelId, l.usedAreaCm2);
        }
      }

      const updatedInv = inventory.map((item) => {
        const used = layoutMap.get(item.panelId) ?? 0;
        if (used <= 0) return item;
        return reserveMaterialInventory(item, used, projectId, now);
      });

      if (firebaseUser) {
        await Promise.all(
          updatedInv
            .filter((it) => it.associatedProjectIds.includes(projectId))
            .map((it) => saveMaterialInventoryDoc(it)),
        );
      }
      setInventory(updatedInv);
      await saveProject({ ...proj, materialsReserved: true });
      showToast(
        'success',
        language === 'en'
          ? 'Materials reserved in Material Library (no double-counting).'
          : 'Materiais reservados na Biblioteca sem dupla contagem.',
      );
    },
    [firebaseUser, inventory, language, projects, saveProject, showToast],
  );

  const consumeMaterialsForProject = useCallback(
    async (projectId: string) => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj || proj.materialsConsumed) return;
      const now = new Date().toISOString();
      const layoutMap = new Map<string, number>();
      for (const l of proj.feasibilityReport?.panelLayouts ?? []) {
        if (l.usedAreaCm2 > 0) {
          layoutMap.set(l.panelId, l.usedAreaCm2);
        }
      }

      const updatedInv = inventory.map((item) => {
        const used = layoutMap.get(item.panelId) ?? 0;
        if (used <= 0) return item;
        return consumeReservedInventory(item, used, now);
      });

      if (firebaseUser) {
        await Promise.all(updatedInv.map((it) => saveMaterialInventoryDoc(it)));
      }
      setInventory(updatedInv);
      await saveProject({ ...proj, materialsReserved: true, materialsConsumed: true });
      showToast(
        'success',
        language === 'en'
          ? 'Physical fabric consumption confirmed in inventory.'
          : 'Consumo físico de tecido confirmado no inventário.',
      );
    },
    [firebaseUser, inventory, language, projects, saveProject, showToast],
  );

  const requestQuotation = useCallback(
    async (params: {
      project: DesignProject;
      atelier: PartnerAtelier;
      estimatedTotalEur: number;
      notes: string;
    }) => {
      const ownerId = firebaseUser?.uid || profile.uid;
      const now = new Date().toISOString();
      const rateRatio = params.atelier.hourlyRateEur / Math.max(1, platformConfig.defaultHourlyRateEur);
      const quotedTotalEur = Math.round(params.estimatedTotalEur * rateRatio * 100) / 100;

      // Ensure project exists in Firestore before quotation references projectId
      if (firebaseUser) {
        await saveProjectDoc({ ...params.project, ownerId, status: 'quotation_requested' });
      }

      const quotation: Quotation = {
        id: `quot_${Date.now()}`,
        ownerId,
        projectId: params.project.id,
        projectTitle: params.project.title,
        atelierId: params.atelier.id,
        atelierName: params.atelier.name,
        requestedAt: now,
        estimatedTotalEur: params.estimatedTotalEur,
        quotedTotalEur,
        leadTimeDays: params.atelier.leadTimeDays,
        status: 'quoted',
        notes: params.notes || (language === 'en' ? 'Technical package attached.' : 'Dossier técnico anexado.'),
        updatedAt: now,
      };

      if (firebaseUser) {
        await saveQuotationDoc(quotation);
      }
      setQuotations((prev) => [quotation, ...prev]);
      setProjects((prev) =>
        prev.map((p) => (p.id === params.project.id ? { ...p, status: 'quotation_requested' } : p)),
      );

      await pushNotification(
        'success',
        language === 'en' ? 'Atelier quotation received' : 'Orçamento de ateliê registado',
        language === 'en'
          ? `${params.atelier.name} responded with €${quotedTotalEur.toFixed(2)} (${params.atelier.leadTimeDays} days).`
          : `${params.atelier.name} apresentou proposta indicativa de €${quotedTotalEur.toFixed(2)} (${params.atelier.leadTimeDays} dias).`,
      );
      showToast(
        'success',
        language === 'en'
          ? `Quotation requested from ${params.atelier.name}.`
          : `Orçamento solicitado a ${params.atelier.name}.`,
      );
    },
    [firebaseUser, language, platformConfig.defaultHourlyRateEur, profile.uid, pushNotification, showToast],
  );

  const approveQuotation = useCallback(
    async (quotationId: string) => {
      const q = quotations.find((item) => item.id === quotationId);
      if (!q) return;
      const now = new Date().toISOString();
      const updatedQuote: Quotation = { ...q, status: 'approved', updatedAt: now };

      const newOrder: Order = {
        id: `ord_${Date.now()}`,
        ownerId: firebaseUser?.uid || profile.uid,
        projectId: q.projectId,
        projectTitle: q.projectTitle,
        quotationId: q.id,
        atelierId: q.atelierId,
        atelierName: q.atelierName,
        totalPriceEur: q.quotedTotalEur,
        paymentStatus: platformConfig.paymentGatewayConfigured ? 'awaiting_payment' : 'pending_gateway_config',
        productionStatus: 'confirmed',
        createdAt: now,
        updatedAt: now,
      };

      if (firebaseUser) {
        await saveQuotationDoc(updatedQuote);
        await saveOrderDoc(newOrder);
      }

      setQuotations((prev) => prev.map((item) => (item.id === quotationId ? updatedQuote : item)));
      setOrders((prev) => [newOrder, ...prev]);
      setProjects((prev) =>
        prev.map((p) => (p.id === q.projectId ? { ...p, status: 'in_production' } : p)),
      );

      await pushNotification(
        'success',
        language === 'en' ? 'Production order created' : 'Encomenda de confeção criada',
        language === 'en'
          ? `Order for "${q.projectTitle}" confirmed with ${q.atelierName}.`
          : `Encomenda de "${q.projectTitle}" confirmada com ${q.atelierName}.`,
      );
      showToast(
        'success',
        language === 'en'
          ? 'Quotation approved and production order created.'
          : 'Orçamento aprovado e encomenda criada.',
      );
      setActiveSection('orders');
    },
    [firebaseUser, language, platformConfig.paymentGatewayConfigured, profile.uid, pushNotification, quotations, showToast],
  );

  const advanceOrderStatus = useCallback(
    async (orderId: string, nextStatus: Order['productionStatus']) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const updated: Order = { ...target, productionStatus: nextStatus, updatedAt: new Date().toISOString() };
      if (firebaseUser) {
        await saveOrderDoc(updated);
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(
        'info',
        language === 'en' ? `Order status updated: ${nextStatus}` : `Estado da encomenda atualizado: ${nextStatus}`,
      );
    },
    [firebaseUser, language, orders, showToast],
  );

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      const next: UserProfile = {
        ...profile,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await saveUserProfile(next, false);
      }
      setProfile(next);
      showToast(
        'success',
        language === 'en' ? 'Account preferences saved.' : 'Preferências de conta guardadas.',
      );
    },
    [firebaseUser, language, profile, showToast],
  );

  const updateBodyMeasurements = useCallback(
    async (measurements: BodyMeasurements) => {
      await updateProfile({ bodyMeasurements: measurements });
    },
    [updateProfile],
  );

  const updatePlatformConfig = useCallback(
    async (config: PlatformConfig) => {
      const next: PlatformConfig = { ...config, updatedAt: new Date().toISOString() };
      if (firebaseUser) {
        await savePlatformConfigDoc(next);
      }
      setPlatformConfig(next);
      showToast(
        'success',
        language === 'en' ? 'Platform configuration saved.' : 'Configuração comercial guardada.',
      );
    },
    [firebaseUser, language, showToast],
  );

  const spendAiCredits = useCallback(
    async (amount: number, reason: string) => {
      const remaining = Math.max(0, profile.aiCredits - amount);
      const tx: CreditTransaction = {
        id: `tx_${Date.now()}`,
        ownerId: firebaseUser?.uid || profile.uid,
        amount: -amount,
        reason,
        createdAt: new Date().toISOString(),
      };
      setCreditTransactions((prev) => [tx, ...prev]);
      const next = { ...profile, aiCredits: remaining, updatedAt: new Date().toISOString() };
      setProfile(next);
      if (firebaseUser) {
        try {
          await saveUserProfile(next, false);
        } catch (err) {
          console.error('Credit deduction sync error:', err);
        }
      }
    },
    [firebaseUser, profile],
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [],
  );

  const exportPersonalData = useCallback(() => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      gdprNotice: 'Atelier Reverie Personal Data Portability Export (EU GDPR Art. 20)',
      profile,
      garments,
      inventory,
      projects,
      quotations,
      orders,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-reverie-gdpr-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [garments, inventory, orders, profile, projects, quotations]);

  const clearPersonalData = useCallback(async () => {
    if (firebaseUser) {
      await Promise.all(garments.map((g) => deleteGarmentDoc(g.id)));
      await Promise.all(projects.map((p) => deleteProjectDoc(p.id)));
    }
    setGarments([]);
    setInventory([]);
    setProjects([]);
    setActiveProjectId(null);
    setQuotations([]);
    setOrders([]);
    setNotifications([]);
    showToast(
      'info',
      language === 'en' ? 'Personal wardrobe and project records cleared.' : 'Registos pessoais de guarda-roupa e projetos removidos.',
    );
  }, [firebaseUser, garments, language, projects, showToast]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects],
  );

  const isAuthenticated = Boolean(firebaseUser) || isDemoMode;
  const isAdmin =
    isDemoMode ||
    profile.role === 'admin' ||
    (Boolean(firebaseUser?.emailVerified) && firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL);

  const value: StudioContextValue = {
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    authReady,
    firebaseUser,
    isDemoMode,
    isAuthenticated,
    isAdmin,
    syncingCloud,
    activeSection,
    setActiveSection,
    profile,
    garments,
    inventory,
    projects,
    activeProjectId,
    setActiveProjectId,
    activeProject,
    quotations,
    orders,
    notifications,
    creditTransactions,
    partnerAteliers: PARTNER_ATELIERS,
    platformConfig,
    toast,
    clearToast,
    signInWithGoogle,
    enterDemoMode,
    signOutUser,
    loadUatStarterSuite,
    upsertGarment,
    removeGarment,
    updateGarmentPanel,
    confirmGarmentDisassembly,
    saveProject,
    removeProject,
    toggleFavoriteProject,
    reserveMaterialsForProject,
    consumeMaterialsForProject,
    requestQuotation,
    approveQuotation,
    advanceOrderStatus,
    updateProfile,
    updateBodyMeasurements,
    updatePlatformConfig,
    spendAiCredits,
    markNotificationRead,
    exportPersonalData,
    clearPersonalData,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used within StudioProvider');
  return ctx;
}
