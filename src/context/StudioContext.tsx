import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseAuthProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import { mapFirebaseAuthError } from '../lib/authValidation';
import { fetchVerifiedSessionRole } from '../lib/aiClient';
import {
  type CloudDeletionReport,
  deleteAllUserCloudData,
  deleteProjectDoc,
  fetchPartnerAteliers,
  fetchUserNotifications,
  fetchUserOrders,
  fetchUserProjects,
  fetchUserQuotations,
  loadPlatformConfig,
  loadUserProfile,
  markNotificationReadDoc,
  saveAtelierApprovalDoc,
  saveNotificationDoc,
  saveOrderDoc,
  savePartnerAtelierDoc,
  savePlatformConfigDoc,
  saveProjectDoc,
  saveQuotationDoc,
  saveUserProfile,
  updateProjectFavoriteDoc,
  updateProjectStatusDoc,
  uploadAcceptedDesignVisualToStorage,
} from '../lib/firestoreStore';
import {
  revokeGarmentPhotoUrls,
  sanitizeSourceGarmentForPersistence,
  stripSourcePhotosForPersistence,
} from '../lib/imagePrivacy';
import type {
  AtelierApprovalRecord,
  BodyMeasurements,
  CreationSession,
  CreationStep,
  CreditTransaction,
  DesignBrief,
  DesignProject,
  FashionConcept,
  FinalGarmentMeasurements,
  FirestoreConnectionReport,
  Language,
  NotificationItem,
  Order,
  PartnerAtelier,
  PlatformConfig,
  ProjectWorkspaceTab,
  Quotation,
  RecoveredPanel,
  SessionSourceGarment,
  StudioSection,
  UserProfile,
} from '../types/studio';
import {
  buildDemoDesignBrief,
  buildDemoSampleSessionGarments,
  createEmptyCreationSession,
  DEFAULT_PLATFORM_CONFIG,
  DEMO_BODY_MEASUREMENTS,
  DEMO_EXAMPLE_ATELIERS,
  EMPTY_BODY_MEASUREMENTS,
} from '../data/seedStudio';
import {
  isPanelMeasurementChanged,
  summarizeGarmentRecovery,
} from '../engine/textileRecovery';
import { recalculateRecoveredPanel } from '../engine/panelGeometry';
import { runSmartFabricOptimization } from '../engine/fabricOptimizer';
import {
  calculateGarmentCost,
  calculateSustainabilityMetrics,
  DEFAULT_COST_ASSUMPTIONS,
} from '../engine/costEstimator';
import { TRANSLATIONS } from '../i18n/translations';

interface StudioContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (typeof TRANSLATIONS)['pt-PT'];
  authReady: boolean;
  firebaseUser: User | null;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  isPartner: boolean;
  isAdmin: boolean;
  syncingCloud: boolean;
  firestoreConnection: FirestoreConnectionReport | null;
  activeSection: StudioSection;
  setActiveSection: (s: StudioSection) => void;
  activeProjectTab: ProjectWorkspaceTab;
  setActiveProjectTab: (tab: ProjectWorkspaceTab) => void;
  openProjectWorkspace: (projectId: string, tab?: ProjectWorkspaceTab) => void;
  profile: UserProfile;
  /** Strictly in-memory temporary creation session (NEVER persisted to DB/localStorage/IndexedDB) */
  session: CreationSession;
  startNewCreationSession: () => void;
  discardCreationSession: () => void;
  setSessionStep: (step: CreationStep) => void;
  loadDemoSessionGarments: () => void;
  upsertSessionSourceGarment: (garment: SessionSourceGarment) => void;
  removeSessionSourceGarment: (garmentId: string) => void;
  updateSessionGarmentPanel: (
    garmentId: string,
    panelId: string,
    updates: Partial<RecoveredPanel>,
  ) => void;
  updateSessionBodyMeasurements: (measurements: BodyMeasurements) => void;
  setSessionSaveBodyToProfile: (save: boolean) => void;
  updateSessionFinalGarmentMeasurements: (measurements: FinalGarmentMeasurements) => void;
  updateSessionBrief: (updates: Partial<DesignBrief>) => void;
  setSessionProposals: (
    proposals: FashionConcept[],
    mode: 'proprietary_engine' | 'demo_example',
  ) => void;
  selectSessionProposal: (proposalId: string) => void;
  updateSessionProposal: (proposal: FashionConcept) => void;
  acceptAndSaveSessionProposal: (options: {
    proposalId: string;
    saveGeneratedVisualWithConsent: boolean;
    customTitle?: string;
  }) => Promise<DesignProject | null>;
  /** Persisted accepted DesignProjects ONLY */
  projects: DesignProject[];
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProject: DesignProject | null;
  quotations: Quotation[];
  orders: Order[];
  notifications: NotificationItem[];
  creditTransactions: CreditTransaction[];
  realPartners: PartnerAtelier[];
  partnerAteliers: PartnerAtelier[];
  platformConfig: PlatformConfig;
  toast: { type: 'info' | 'success' | 'warning'; text: string } | null;
  clearToast: () => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signInWithEmail: (params: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (params: {
    displayName: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  emailVerificationNeeded: boolean;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  enterDemoMode: () => void;
  exitDemoToAuth: (mode?: 'login' | 'signup') => void;
  pendingAuthMode: 'login' | 'signup' | null;
  clearPendingAuthMode: () => void;
  signOutUser: () => Promise<void>;
  saveProject: (project: DesignProject) => Promise<void>;
  removeProject: (projectId: string) => Promise<void>;
  toggleFavoriteProject: (projectId: string) => Promise<void>;
  savePartnerProfile: (partner: PartnerAtelier) => Promise<void>;
  submitPartnerQuote: (params: {
    quotationId: string;
    quotedTotalEur: number;
    leadTimeDays: number;
    notes: string;
  }) => Promise<void>;
  applyAtelierApproval: (projectId: string, approval: AtelierApprovalRecord) => Promise<void>;
  requestQuotation: (params: {
    project: DesignProject;
    atelier: PartnerAtelier;
    estimatedTotalEur: number;
    notes: string;
  }) => Promise<void>;
  approveQuotation: (quotationId: string) => Promise<void>;
  advanceOrderStatus: (orderId: string, nextStatus: Order['productionStatus']) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  grantAiProcessingConsent: () => Promise<void>;
  updatePlatformConfig: (config: PlatformConfig) => Promise<void>;
  recordLocalCreditUsage: (amount: number, reason: string) => void;
  markNotificationRead: (id: string) => Promise<void>;
  exportPersonalData: () => void;
  clearPersonalData: () => Promise<{ ok: boolean; error?: string; report?: CloudDeletionReport }>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const DEMO_PROFILE: UserProfile = {
  uid: 'demo-atelier-guest',
  email: 'convidada@atelierreverie.pt',
  displayName: 'Convidada Atelier (Demo)',
  preferredLanguage: 'pt-PT',
  role: 'customer',
  aiCredits: 15,
  planId: 'free',
  gdprConsent: false,
  aiProcessingConsent: false,
  bodyMeasurements: DEMO_BODY_MEASUREMENTS,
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
  const [firestoreConnection, setFirestoreConnection] = useState<FirestoreConnectionReport | null>(null);
  const [verifiedServerRole, setVerifiedServerRole] = useState<'customer' | 'partner' | 'admin' | null>(null);
  const [activeSection, setActiveSection] = useState<StudioSection>('dashboard');
  const [activeProjectTab, setActiveProjectTab] = useState<ProjectWorkspaceTab>('design');

  const [profile, setProfile] = useState<UserProfile>(DEMO_PROFILE);
  const [session, setSession] = useState<CreationSession>(() =>
    createEmptyCreationSession('pt-PT'),
  );
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [realPartners, setRealPartners] = useState<PartnerAtelier[]>([]);
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>([
    {
      id: 'tx-welcome',
      ownerId: 'demo-atelier-guest',
      amount: 15,
      reason: 'Créditos iniciais da conta',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'warning'; text: string } | null>(
    null,
  );
  const [pendingAuthMode, setPendingAuthMode] = useState<'login' | 'signup' | null>(null);

  const openProjectWorkspace = useCallback(
    (projectId: string, tab: ProjectWorkspaceTab = 'design') => {
      setActiveProjectId(projectId);
      setActiveProjectTab(tab);
      setActiveSection('creations');
    },
    [],
  );

  // Refs to avoid stale closures inside onAuthStateChanged & signup race conditions
  const languageRef = useRef<Language>(language);
  languageRef.current = language;
  const pendingSignUpNameRef = useRef<string | null>(null);

  // Keep ref to latest session garments so unmount/sign-out always revokes Object URLs
  const sessionGarmentsRef = useRef<SessionSourceGarment[]>(session.sourceGarments);
  sessionGarmentsRef.current = session.sourceGarments;

  useEffect(() => {
    return () => {
      revokeGarmentPhotoUrls(sessionGarmentsRef.current);
    };
  }, []);

  // Warn user before leaving/reloading page if an active creation session has unsaved data
  useEffect(() => {
    if (!session.hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [session.hasUnsavedChanges]);

  const showToast = useCallback((type: 'info' | 'success' | 'warning', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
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

  // Firebase Auth listener + hydration of ACCEPTED projects only (no permanent wardrobe/inventory)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setVerifiedServerRole(null);
        return;
      }

      setIsDemoMode(false);
      setSyncingCloud(true);
      const activeLang = languageRef.current;
      try {
        const [sessionRoleRes, connReport] = await Promise.all([
          fetchVerifiedSessionRole(activeLang),
          testFirestoreConnection(),
        ]);
        setFirestoreConnection(connReport);
        const resolvedRole = sessionRoleRes?.role ?? 'customer';
        setVerifiedServerRole(resolvedRole);

        let loadedProfile = await loadUserProfile(user.uid);
        if (!loadedProfile) {
          const now = new Date().toISOString();
          const resolvedDisplayName =
            pendingSignUpNameRef.current?.trim() ||
            user.displayName?.trim() ||
            'Membro Atelier';
          pendingSignUpNameRef.current = null;
          // PRIVACY: Explicit consents start FALSE until customer opts in explicitly
          loadedProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: resolvedDisplayName,
            photoURL: user.photoURL || undefined,
            preferredLanguage: activeLang,
            role: resolvedRole === 'admin' ? 'admin' : 'customer',
            aiCredits: 15,
            planId: 'free',
            gdprConsent: false,
            aiProcessingConsent: false,
            createdAt: now,
            updatedAt: now,
          };
          await saveUserProfile(loadedProfile, true);
        } else {
          pendingSignUpNameRef.current = null;
        }
        setProfile(loadedProfile);
        if (loadedProfile.preferredLanguage) {
          setLanguageState(loadedProfile.preferredLanguage);
          document.documentElement.lang = loadedProfile.preferredLanguage;
        }

        const [
          cloudProjects,
          cloudQuotations,
          cloudOrders,
          cloudNotifications,
          cloudConfig,
          cloudPartners,
        ] = await Promise.all([
          fetchUserProjects(user.uid),
          fetchUserQuotations(user.uid),
          fetchUserOrders(user.uid),
          fetchUserNotifications(user.uid),
          loadPlatformConfig(),
          fetchPartnerAteliers(),
        ]);

        setProjects(cloudProjects);
        if (cloudProjects.length > 0) {
          setActiveProjectId(cloudProjects[0].id);
        }
        setQuotations(cloudQuotations);
        setOrders(cloudOrders);
        setNotifications(cloudNotifications);
        setRealPartners(cloudPartners.filter((p) => !p.isDemoExample && p.active !== false));
        if (cloudConfig) {
          setPlatformConfig(cloudConfig);
        }
      } catch (error) {
        console.error('Error hydrating Firebase workspace:', error);
        showToast(
          'warning',
          languageRef.current === 'en'
            ? 'Could not fully sync with Firebase Firestore. Please check your connection or rules.'
            : 'Não foi possível sincronizar totalmente com o Firebase Firestore. Verifique a ligação ou permissões.',
        );
      } finally {
        setSyncingCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveSection('dashboard');
      showToast(
        'success',
        language === 'en'
          ? 'Signed in to Firebase Atelier.'
          : 'Sessão iniciada no Atelier Firebase.',
      );
      return { ok: true };
    } catch (error: any) {
      const msg = mapFirebaseAuthError(error?.code, error?.message, language);
      showToast('warning', msg);
      return { ok: false, error: msg };
    }
  }, [language, showToast]);

  const signInWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      rememberMe?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        await setPersistence(
          auth,
          params.rememberMe === false ? browserSessionPersistence : browserLocalPersistence,
        );
        await signInWithEmailAndPassword(auth, params.email.trim(), params.password);
        setActiveSection('dashboard');
        showToast(
          'success',
          language === 'en'
            ? 'Welcome back to Atelier Reverie.'
            : 'Bem-vinda de volta ao Atelier Reverie.',
        );
        return { ok: true };
      } catch (error: any) {
        const msg = mapFirebaseAuthError(error?.code, error?.message, language);
        return { ok: false, error: msg };
      }
    },
    [language, showToast],
  );

  const signUpWithEmail = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const cleanName = params.displayName.trim();
      pendingSignUpNameRef.current = cleanName || null;
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          params.email.trim(),
          params.password,
        );
        if (cleanName) {
          await updateFirebaseAuthProfile(cred.user, {
            displayName: cleanName,
          });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking: verification email can be resent from the Atelier banner
        }
        setActiveSection('dashboard');
        showToast(
          'success',
          language === 'en'
            ? 'Your Atelier Reverie account is ready. Please check your email to verify your address.'
            : 'A sua conta Atelier Reverie foi criada. Verifique a sua caixa de entrada para confirmar o email.',
        );
        return { ok: true };
      } catch (error: any) {
        pendingSignUpNameRef.current = null;
        const msg = mapFirebaseAuthError(error?.code, error?.message, language);
        return { ok: false, error: msg };
      }
    },
    [language, showToast],
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        showToast(
          'success',
          language === 'en'
            ? 'Password reset instructions have been sent to your email.'
            : 'Enviámos as instruções de recuperação para o seu email.',
        );
        return { ok: true };
      } catch (error: any) {
        const msg = mapFirebaseAuthError(error?.code, error?.message, language);
        return { ok: false, error: msg };
      }
    },
    [language, showToast],
  );

  const resendVerificationEmail = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: language === 'en' ? 'Not signed in.' : 'Sem sessão iniciada.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      showToast(
        'success',
        language === 'en'
          ? 'Verification email resent. Please check your inbox.'
          : 'Email de verificação reenviado. Por favor verifique a sua caixa de entrada.',
      );
      return { ok: true };
    } catch (error: any) {
      const msg = mapFirebaseAuthError(error?.code, error?.message, language);
      showToast('warning', msg);
      return { ok: false, error: msg };
    }
  }, [language, showToast]);

  const enterDemoMode = useCallback(() => {
    setPendingAuthMode(null);
    setIsDemoMode(true);
    setActiveSection('dashboard');
  }, []);

  const exitDemoToAuth = useCallback((mode: 'login' | 'signup' = 'login') => {
    setIsDemoMode(false);
    setPendingAuthMode(mode);
  }, []);

  const clearPendingAuthMode = useCallback(() => {
    setPendingAuthMode(null);
  }, []);

  const discardCreationSession = useCallback(() => {
    revokeGarmentPhotoUrls(sessionGarmentsRef.current);
    setSession(createEmptyCreationSession(language, profile.bodyMeasurements));
  }, [language, profile.bodyMeasurements]);

  const startNewCreationSession = useCallback(() => {
    revokeGarmentPhotoUrls(sessionGarmentsRef.current);
    setSession(createEmptyCreationSession(language, profile.bodyMeasurements));
    setActiveSection('create');
  }, [language, profile.bodyMeasurements]);

  const signOutUser = useCallback(async () => {
    revokeGarmentPhotoUrls(sessionGarmentsRef.current);
    if (firebaseUser) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setSession(createEmptyCreationSession(language));
    setProjects([]);
    setActiveProjectId(null);
    setQuotations([]);
    setOrders([]);
    setNotifications([]);
    setProfile(DEMO_PROFILE);
  }, [firebaseUser, language]);

  // ==================== TEMPORARY SESSION ACTIONS ====================
  const setSessionStep = useCallback((step: CreationStep) => {
    setSession((prev) => ({ ...prev, step }));
  }, []);

  const loadDemoSessionGarments = useCallback(() => {
    revokeGarmentPhotoUrls(sessionGarmentsRef.current);
    const demoGarments = buildDemoSampleSessionGarments(language);
    const demoBrief = buildDemoDesignBrief(
      demoGarments.map((g) => g.id),
      language,
    );
    setSession((prev) => ({
      ...prev,
      sourceGarments: demoGarments,
      bodyMeasurements: prev.bodyMeasurements.bustCm
        ? prev.bodyMeasurements
        : { ...DEMO_BODY_MEASUREMENTS },
      brief: demoBrief,
      proposals: [],
      selectedProposalId: null,
      generationMode: null,
      hasUnsavedChanges: true,
    }));
    showToast(
      'info',
      language === 'en'
        ? '4 temporary demonstration garments loaded into this session (not saved permanently).'
        : '4 peças temporárias de demonstração carregadas nesta sessão (não guardadas permanentemente).',
    );
  }, [language, showToast]);

  const upsertSessionSourceGarment = useCallback((garment: SessionSourceGarment) => {
    const summary = summarizeGarmentRecovery(garment.recoveredPanels);
    const enriched: SessionSourceGarment = { ...garment, ...summary };
    setSession((prev) => {
      const exists = prev.sourceGarments.some((g) => g.id === enriched.id);
      const nextGarments = exists
        ? prev.sourceGarments.map((g) => (g.id === enriched.id ? enriched : g))
        : [...prev.sourceGarments, enriched];
      return {
        ...prev,
        sourceGarments: nextGarments,
        brief: {
          ...prev.brief,
          selectedGarmentIds: nextGarments.map((g) => g.id),
        },
        hasUnsavedChanges: true,
      };
    });
  }, []);

  const removeSessionSourceGarment = useCallback((garmentId: string) => {
    setSession((prev) => {
      const target = prev.sourceGarments.find((g) => g.id === garmentId);
      if (target) revokeGarmentPhotoUrls([target]);
      const nextGarments = prev.sourceGarments.filter((g) => g.id !== garmentId);
      return {
        ...prev,
        sourceGarments: nextGarments,
        brief: {
          ...prev.brief,
          selectedGarmentIds: nextGarments.map((g) => g.id),
        },
        hasUnsavedChanges: nextGarments.length > 0 || prev.proposals.length > 0,
      };
    });
  }, []);

  const updateSessionGarmentPanel = useCallback(
    (garmentId: string, panelId: string, updates: Partial<RecoveredPanel>) => {
      setSession((prev) => {
        const nextGarments = prev.sourceGarments.map((g) => {
          if (g.id !== garmentId) return g;
          const nextPanels = g.recoveredPanels.map((panel) => {
            if (panel.id !== panelId) return panel;
            const lengthCm = updates.lengthCm ?? panel.lengthCm;
            const widthCm = updates.widthCm ?? panel.widthCm;
            const damagePercent = updates.damagePercent ?? panel.damagePercent;
            const dimsChanged = isPanelMeasurementChanged(panel, {
              lengthCm,
              widthCm,
              damagePercent: panel.damagePercent, // only physical cm changes promote to physically_measured
            });
            // HONESTY RULE: Never promote unchanged prefilled estimates to physically_measured
            const nextProvenance =
              updates.provenance ?? (dimsChanged ? 'physically_measured' : panel.provenance);

            return recalculateRecoveredPanel(
              {
                ...panel,
                ...updates,
                lengthCm,
                widthCm,
                damagePercent,
              },
              {
                lengthCm,
                widthCm,
                damagePercent,
                damageRegions: updates.damageRegions ?? panel.damageRegions,
                usabilityClassification: updates.usabilityClassification,
                userOverriddenUsability:
                  updates.userOverriddenUsability ??
                  (updates.usabilityClassification ? true : panel.userOverriddenUsability),
                provenance: nextProvenance,
                confirmedDisassembled:
                  updates.confirmedDisassembled ?? (dimsChanged ? true : panel.confirmedDisassembled),
                language,
              },
            );
          });
          const summary = summarizeGarmentRecovery(nextPanels);
          return { ...g, recoveredPanels: nextPanels, ...summary };
        });
        return { ...prev, sourceGarments: nextGarments, hasUnsavedChanges: true };
      });
    },
    [language],
  );

  const updateSessionBodyMeasurements = useCallback((measurements: BodyMeasurements) => {
    setSession((prev) => ({
      ...prev,
      bodyMeasurements: measurements,
      hasUnsavedChanges: true,
    }));
  }, []);

  const setSessionSaveBodyToProfile = useCallback((save: boolean) => {
    setSession((prev) => ({ ...prev, saveBodyToProfile: save }));
  }, []);

  const updateSessionFinalGarmentMeasurements = useCallback(
    (measurements: FinalGarmentMeasurements) => {
      setSession((prev) => ({
        ...prev,
        finalGarmentMeasurements: measurements,
        hasUnsavedChanges: true,
      }));
    },
    [],
  );

  const updateSessionBrief = useCallback((updates: Partial<DesignBrief>) => {
    setSession((prev) => ({
      ...prev,
      brief: { ...prev.brief, ...updates },
      hasUnsavedChanges: true,
    }));
  }, []);

  const setSessionProposals = useCallback(
    (proposals: FashionConcept[], mode: 'proprietary_engine' | 'demo_example') => {
      setSession((prev) => {
        const allPanels = prev.sourceGarments.flatMap((g) => g.recoveredPanels);
        const evaluated = proposals.slice(0, 3).map((proposal) => {
          const report = runSmartFabricOptimization({
            patternPieces: proposal.patternPieces,
            availablePanels: allPanels,
            additionalMaterials: proposal.additionalMaterials,
            atelierValidated: false,
            language,
          });
          return {
            ...proposal,
            validationStage: report.validationStage,
            feasibilityReport: report,
          };
        });
        return {
          ...prev,
          proposals: evaluated,
          selectedProposalId: evaluated[0]?.id ?? null,
          generationMode: mode,
          step: 'proposals',
          hasUnsavedChanges: true,
        };
      });
    },
    [language],
  );

  const selectSessionProposal = useCallback((proposalId: string) => {
    setSession((prev) => ({ ...prev, selectedProposalId: proposalId }));
  }, []);

  const updateSessionProposal = useCallback(
    (proposal: FashionConcept) => {
      setSession((prev) => {
        const allPanels = prev.sourceGarments.flatMap((g) => g.recoveredPanels);
        const report = runSmartFabricOptimization({
          patternPieces: proposal.patternPieces,
          availablePanels: allPanels,
          additionalMaterials: proposal.additionalMaterials,
          atelierValidated: false,
          language,
        });
        const evaluated: FashionConcept = {
          ...proposal,
          validationStage: report.validationStage,
          feasibilityReport: report,
        };
        return {
          ...prev,
          proposals: prev.proposals.map((p) => (p.id === evaluated.id ? evaluated : p)),
          hasUnsavedChanges: true,
        };
      });
    },
    [language],
  );

  // ==================== EXPLICIT ACCEPTANCE & SAVE (ZERO SOURCE PHOTOS) ====================
  const acceptAndSaveSessionProposal = useCallback(
    async (options: {
      proposalId: string;
      saveGeneratedVisualWithConsent: boolean;
      customTitle?: string;
    }): Promise<DesignProject | null> => {
      const chosen = session.proposals.find((p) => p.id === options.proposalId);
      if (!chosen) return null;

      const ownerId = firebaseUser?.uid || profile.uid;
      const now = new Date().toISOString();
      const projectId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const sanitizedSources = session.sourceGarments.map(sanitizeSourceGarmentForPersistence);
      const allPanels = sanitizedSources.flatMap((s) => s.recoveredPanels);
      const feasibility = runSmartFabricOptimization({
        patternPieces: chosen.patternPieces,
        availablePanels: allPanels,
        additionalMaterials: chosen.additionalMaterials,
        atelierValidated: false,
        language,
      });

      const costAssumptions = {
        ...DEFAULT_COST_ASSUMPTIONS,
        tailorHourlyRateEur: platformConfig.defaultHourlyRateEur,
        vatPercent: platformConfig.defaultVatPercent,
        platformFeePercent: platformConfig.defaultPlatformFeePercent,
        deliveryEur: platformConfig.defaultDeliveryEur,
      };

      const costEstimateDiy = calculateGarmentCost({
        concept: chosen,
        feasibility,
        assumptions: costAssumptions,
        productionMode: 'diy',
        priceStage: 'estimated',
        language,
      });
      const costEstimateAtelier = calculateGarmentCost({
        concept: chosen,
        feasibility,
        assumptions: costAssumptions,
        productionMode: 'atelier',
        priceStage: 'estimated',
        language,
      });
      const sustainability = calculateSustainabilityMetrics({
        sourceGarments: sanitizedSources,
        feasibility,
        additionalMaterialsCount: chosen.additionalMaterials.length,
      });

      // ONLY upload accepted proprietary generated visual if user explicitly consented AND signed in
      const isGeneratedVisual =
        chosen.visualKind === 'local_realistic' || chosen.visualKind === 'ai_generated';
      let acceptedVisualUrl: string | undefined;
      let demoInMemoryVisualUrl: string | undefined;
      if (
        options.saveGeneratedVisualWithConsent &&
        chosen.previewImageUrl &&
        isGeneratedVisual &&
        firebaseUser
      ) {
        const uploaded = await uploadAcceptedDesignVisualToStorage(
          firebaseUser.uid,
          projectId,
          chosen.previewImageUrl,
        );
        if (uploaded) acceptedVisualUrl = uploaded;
      } else if (
        options.saveGeneratedVisualWithConsent &&
        chosen.previewImageUrl &&
        isGeneratedVisual &&
        !firebaseUser &&
        chosen.previewImageUrl.startsWith('data:image/')
      ) {
        // Demo mode only (strictly in-memory; never persisted to Firestore/localStorage)
        demoInMemoryVisualUrl = chosen.previewImageUrl;
      } else if (
        options.saveGeneratedVisualWithConsent &&
        chosen.previewImageUrl &&
        !chosen.previewImageUrl.startsWith('data:image/') &&
        !chosen.previewImageUrl.startsWith('blob:')
      ) {
        acceptedVisualUrl = chosen.previewImageUrl;
      }

      const rawProject: DesignProject = {
        id: projectId,
        ownerId,
        title: (options.customTitle || chosen.name).trim(),
        brief: { ...session.brief, targetCategory: chosen.targetCategory },
        sourceMaterials: sanitizedSources,
        concepts: session.proposals.map((p) => ({
          ...p,
          validationStage:
            p.id === chosen.id ? feasibility.validationStage : p.validationStage,
          feasibilityReport: p.id === chosen.id ? feasibility : p.feasibilityReport,
        })),
        selectedConceptId: chosen.id,
        acceptedVisualUrl,
        acceptedVisualSavedWithConsent: Boolean(acceptedVisualUrl || demoInMemoryVisualUrl),
        validationStage: feasibility.validationStage,
        feasibilityReport: feasibility,
        costEstimateDiy,
        costEstimateAtelier,
        costAssumptions,
        sustainability,
        bodyMeasurements: session.bodyMeasurements.bustCm
          ? { ...session.bodyMeasurements }
          : undefined,
        finalGarmentMeasurements: { ...session.finalGarmentMeasurements },
        atelierValidated: false,
        projectVersion: 1,
        isFavorite: false,
        isDemoProject: session.generationMode === 'demo_example' || Boolean(chosen.isDemoConcept),
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      };

      // Guarantee zero source photos / data URLs / blob URLs persist
      const cleanProject = stripSourcePhotosForPersistence(rawProject);

      if (firebaseUser) {
        await saveProjectDoc(cleanProject);
        if (session.saveBodyToProfile && session.bodyMeasurements.bustCm) {
          const nextProfile: UserProfile = {
            ...profile,
            bodyMeasurements: { ...session.bodyMeasurements },
            updatedAt: now,
          };
          await saveUserProfile(nextProfile, false);
          setProfile(nextProfile);
        }
      } else if (session.saveBodyToProfile && session.bodyMeasurements.bustCm) {
        setProfile((prev) => ({
          ...prev,
          bodyMeasurements: { ...session.bodyMeasurements },
          updatedAt: now,
        }));
      }

      const inMemoryProject: DesignProject = demoInMemoryVisualUrl
        ? {
            ...cleanProject,
            acceptedVisualUrl: demoInMemoryVisualUrl,
            acceptedVisualSavedWithConsent: true,
          }
        : cleanProject;

      setProjects((prev) => [inMemoryProject, ...prev]);
      setActiveProjectId(inMemoryProject.id);

      // Clean up temporary session & revoke all source photo Object URLs immediately upon completion
      revokeGarmentPhotoUrls(sessionGarmentsRef.current);
      setSession(
        createEmptyCreationSession(
          language,
          session.saveBodyToProfile ? session.bodyMeasurements : profile.bodyMeasurements,
        ),
      );

      await pushNotification(
        'success',
        language === 'en' ? 'Creation accepted & saved' : 'Criação aceite e guardada',
        language === 'en'
          ? `"${inMemoryProject.title}" was saved to My Projects. Temporary source photographs were cleared from memory.`
          : `"${inMemoryProject.title}" foi guardada em Os Meus Projetos. As fotografias temporárias de origem foram removidas da memória.`,
      );
      showToast(
        'success',
        firebaseUser
          ? language === 'en'
            ? `"${inMemoryProject.title}" saved to Firebase (source photos cleared).`
            : `"${inMemoryProject.title}" guardada no Firebase (fotografias de origem limpas).`
          : language === 'en'
            ? `"${inMemoryProject.title}" saved in preview session (source photos cleared).`
            : `"${inMemoryProject.title}" guardada na sessão de demonstração (fotografias de origem limpas).`,
      );
      return inMemoryProject;
    },
    [
      firebaseUser,
      language,
      platformConfig.defaultDeliveryEur,
      platformConfig.defaultHourlyRateEur,
      platformConfig.defaultPlatformFeePercent,
      platformConfig.defaultVatPercent,
      profile,
      pushNotification,
      session,
      showToast,
    ],
  );

  // ==================== ACCEPTED PROJECTS ====================
  const saveProject = useCallback(
    async (project: DesignProject) => {
      const ownerId = firebaseUser?.uid || profile.uid;
      const clean = stripSourcePhotosForPersistence({
        ...project,
        ownerId,
        updatedAt: new Date().toISOString(),
      });
      if (firebaseUser) {
        await saveProjectDoc(clean);
      }
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === clean.id);
        return exists ? prev.map((p) => (p.id === clean.id ? clean : p)) : [clean, ...prev];
      });
      setActiveProjectId(clean.id);
      showToast(
        'success',
        language === 'en' ? `Creation "${clean.title}" updated.` : `Criação "${clean.title}" atualizada.`,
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
      showToast(
        'info',
        language === 'en' ? 'Creation removed.' : 'Criação eliminada.',
      );
    },
    [activeProjectId, firebaseUser, language, showToast],
  );

  const toggleFavoriteProject = useCallback(
    async (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      const nextFav = !target.isFavorite;
      if (firebaseUser) {
        await updateProjectFavoriteDoc(projectId, nextFav);
      }
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, isFavorite: nextFav, updatedAt: new Date().toISOString() } : p,
        ),
      );
      showToast(
        'success',
        nextFav
          ? language === 'en'
            ? `Added "${target.title}" to favorites.`
            : `"${target.title}" adicionada aos favoritos.`
          : language === 'en'
            ? `Removed "${target.title}" from favorites.`
            : `"${target.title}" removida dos favoritos.`,
      );
    },
    [firebaseUser, language, projects, showToast],
  );

  // ==================== PARTNER ATELIER ACTIONS ====================
  const savePartnerProfile = useCallback(
    async (partner: PartnerAtelier) => {
      const now = new Date().toISOString();
      const normalized: PartnerAtelier = {
        ...partner,
        ownerUid: partner.ownerUid || firebaseUser?.uid || profile.uid,
        isDemoExample: false,
        updatedAt: now,
        createdAt: partner.createdAt || now,
      };
      if (firebaseUser) {
        await savePartnerAtelierDoc(normalized);
      }
      setRealPartners((prev) => {
        const exists = prev.some((p) => p.id === normalized.id);
        return exists
          ? prev.map((p) => (p.id === normalized.id ? normalized : p))
          : [normalized, ...prev];
      });
      showToast(
        'success',
        language === 'en' ? 'Partner atelier profile saved.' : 'Perfil de ateliê parceiro guardado.',
      );
    },
    [firebaseUser, language, profile.uid, showToast],
  );

  const submitPartnerQuote = useCallback(
    async (params: {
      quotationId: string;
      quotedTotalEur: number;
      leadTimeDays: number;
      notes: string;
    }) => {
      const target = quotations.find((q) => q.id === params.quotationId);
      if (!target) return;
      const updated: Quotation = {
        ...target,
        quotedTotalEur: params.quotedTotalEur,
        leadTimeDays: params.leadTimeDays,
        notes: params.notes,
        status: 'quoted',
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await saveQuotationDoc(updated);
      }
      setQuotations((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      showToast(
        'success',
        language === 'en' ? 'Quotation submitted to customer.' : 'Orçamento enviado ao cliente.',
      );
    },
    [firebaseUser, language, quotations, showToast],
  );

  const applyAtelierApproval = useCallback(
    async (projectId: string, approval: AtelierApprovalRecord) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      const concept =
        target.concepts.find((c) => c.id === target.selectedConceptId) ?? target.concepts[0];
      const allPanels = target.sourceMaterials.flatMap((s) => s.recoveredPanels);
      const feasibility = concept
        ? runSmartFabricOptimization({
            patternPieces: concept.patternPieces,
            availablePanels: allPanels,
            additionalMaterials: concept.additionalMaterials,
            atelierApproval: approval,
            language,
          })
        : target.feasibilityReport;

      const updated: DesignProject = {
        ...target,
        atelierApproval: approval,
        atelierValidated: Boolean(feasibility?.atelierValidated),
        feasibilityReport: feasibility,
        validationStage: feasibility?.validationStage ?? target.validationStage,
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await saveAtelierApprovalDoc(approval, target.ownerId);
      }
      await saveProject(updated);
    },
    [firebaseUser, language, projects, saveProject],
  );

  // ==================== QUOTATIONS & ORDERS (HONEST DEMO / UNCONFIGURED SEPARATION) ====================
  const requestQuotation = useCallback(
    async (params: {
      project: DesignProject;
      atelier: PartnerAtelier;
      estimatedTotalEur: number;
      notes: string;
    }) => {
      const ownerId = firebaseUser?.uid || profile.uid;
      const now = new Date().toISOString();
      const rateRatio =
        params.atelier.hourlyRateEur / Math.max(1, platformConfig.defaultHourlyRateEur);
      const isDemo = params.atelier.isDemoExample || !platformConfig.partnerNetworkConfigured;
      const atelierAdjustedEstimate = Math.round(params.estimatedTotalEur * rateRatio * 100) / 100;

      if (firebaseUser) {
        await updateProjectStatusDoc(params.project.id, 'quotation_requested');
      }

      // SECURITY: Customer-created quotations always keep quotedTotalEur = null (only verified partner/admin may set official partner quotes)
      const quotation: Quotation = {
        id: `quot_${Date.now()}`,
        ownerId,
        projectId: params.project.id,
        projectTitle: params.project.title,
        atelierId: params.atelier.id,
        atelierName: params.atelier.name,
        requestedAt: now,
        estimatedTotalEur: atelierAdjustedEstimate,
        quotedTotalEur: null,
        leadTimeDays: params.atelier.leadTimeDays,
        status: isDemo ? 'requested' : 'awaiting_atelier_response',
        isDemoSimulation: isDemo,
        notes:
          params.notes ||
          (language === 'en' ? 'Technical dossier attached.' : 'Dossier técnico anexado.'),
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
        'info',
        language === 'en' ? 'Quotation request logged' : 'Pedido de orçamento registado',
        language === 'en'
          ? `Request logged for "${params.project.title}" — indicative amount €${atelierAdjustedEstimate.toFixed(2)}.`
          : `Pedido registado para "${params.project.title}" — valor estimado €${atelierAdjustedEstimate.toFixed(2)}.`,
      );
      showToast(
        'success',
        language === 'en'
          ? 'Quotation request recorded.'
          : 'Pedido de orçamento registado.',
      );
    },
    [
      firebaseUser,
      language,
      platformConfig.defaultHourlyRateEur,
      platformConfig.partnerNetworkConfigured,
      profile.uid,
      pushNotification,
      showToast,
    ],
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
        totalPriceEur: q.quotedTotalEur ?? q.estimatedTotalEur,
        paymentStatus: platformConfig.paymentGatewayConfigured
          ? 'awaiting_payment'
          : 'pending_gateway_config',
        productionStatus: 'confirmed',
        isDemoSimulation: Boolean(q.isDemoSimulation),
        createdAt: now,
        updatedAt: now,
      };

      if (firebaseUser) {
        await saveQuotationDoc(updatedQuote);
        await saveOrderDoc(newOrder);
        await updateProjectStatusDoc(q.projectId, 'in_production');
      }

      setQuotations((prev) => prev.map((item) => (item.id === quotationId ? updatedQuote : item)));
      setOrders((prev) => [newOrder, ...prev]);
      setProjects((prev) =>
        prev.map((p) => (p.id === q.projectId ? { ...p, status: 'in_production' } : p)),
      );

      showToast(
        'success',
        q.isDemoSimulation
          ? language === 'en'
            ? `Order recorded — Amount due: €${newOrder.totalPriceEur.toFixed(2)} (online payment not yet active).`
            : `Encomenda registada — Valor a pagar: €${newOrder.totalPriceEur.toFixed(2)} (pagamento online ainda não ativo).`
          : language === 'en'
            ? `Order confirmed — Amount due: €${newOrder.totalPriceEur.toFixed(2)}.`
            : `Encomenda confirmada — Valor a pagar: €${newOrder.totalPriceEur.toFixed(2)}.`,
      );
    },
    [firebaseUser, language, platformConfig.paymentGatewayConfigured, profile.uid, quotations, showToast],
  );

  const advanceOrderStatus = useCallback(
    async (orderId: string, nextStatus: Order['productionStatus']) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const updated: Order = {
        ...target,
        productionStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await saveOrderDoc(updated);
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    },
    [firebaseUser, orders],
  );

  // ==================== PROFILE, CONSENT & GDPR ====================
  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      const next: UserProfile = {
        ...profile,
        ...updates,
        // Never allow client helper to self-elevate role/credits/planId
        role: profile.role,
        aiCredits: profile.aiCredits,
        planId: profile.planId,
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

  const grantAiProcessingConsent = useCallback(async () => {
    const now = new Date().toISOString();
    const next: UserProfile = {
      ...profile,
      aiProcessingConsent: true,
      aiProcessingConsentAt: now,
      updatedAt: now,
    };
    if (firebaseUser) {
      await saveUserProfile(next, false);
    }
    setProfile(next);
  }, [firebaseUser, profile]);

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

  const recordLocalCreditUsage = useCallback(
    (amount: number, reason: string) => {
      const tx: CreditTransaction = {
        id: `tx_${Date.now()}`,
        ownerId: firebaseUser?.uid || profile.uid,
        amount: -amount,
        reason,
        createdAt: new Date().toISOString(),
      };
      setCreditTransactions((prev) => [tx, ...prev]);
      setProfile((prev) => ({
        ...prev,
        aiCredits: Math.max(0, prev.aiCredits - amount),
      }));
    },
    [firebaseUser, profile.uid],
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      if (firebaseUser) {
        try {
          await markNotificationReadDoc(id);
        } catch {
          // Ignore non-critical read-state sync failures
        }
      }
    },
    [firebaseUser],
  );

  const exportPersonalData = useCallback(() => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      gdprNotice:
        'Atelier Reverie Personal Data Portability Export (EU GDPR Art. 20). Original source photographs are never stored.',
      profile,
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
  }, [orders, profile, projects, quotations]);

  const clearPersonalData = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    report?: CloudDeletionReport;
  }> => {
    try {
      let report: CloudDeletionReport | undefined;
      if (firebaseUser) {
        report = await deleteAllUserCloudData(firebaseUser.uid, firebaseUser);
      }
      revokeGarmentPhotoUrls(sessionGarmentsRef.current);
      setSession(createEmptyCreationSession(language));
      setProjects([]);
      setActiveProjectId(null);
      setQuotations([]);
      setOrders([]);
      setNotifications([]);
      setProfile((prev) => ({
        ...prev,
        bodyMeasurements: { ...EMPTY_BODY_MEASUREMENTS },
        gdprConsent: false,
        aiProcessingConsent: false,
      }));

      if (report && report.warnings.length > 0) {
        const partialMsg =
          language === 'en'
            ? `Deleted ${report.deletedDocs} Firestore doc(s) and ${report.deletedStorageFiles} visual(s), with warnings: ${report.warnings.join(' | ')}`
            : `Eliminados ${report.deletedDocs} registo(s) no Firestore e ${report.deletedStorageFiles} visual(is), com avisos: ${report.warnings.join(' | ')}`;
        showToast('warning', partialMsg);
        return { ok: false, error: partialMsg, report };
      }

      showToast(
        'info',
        firebaseUser
          ? language === 'en'
            ? `All cloud records (${report?.deletedDocs ?? 0} docs, ${report?.deletedStorageFiles ?? 0} visuals) and authentication account were deleted.`
            : `Todos os registos na nuvem (${report?.deletedDocs ?? 0} documentos, ${report?.deletedStorageFiles ?? 0} visuais) e a conta de autenticação foram eliminados.`
          : language === 'en'
            ? 'Local preview session data cleared.'
            : 'Dados da sessão de demonstração local limpos.',
      );
      return { ok: true, report };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Failed to delete cloud records. Please retry.'
            : 'Falha ao eliminar os registos na nuvem. Tente novamente.';
      showToast('warning', msg);
      return { ok: false, error: msg };
    }
  }, [firebaseUser, language, showToast]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects],
  );

  const isAuthenticated = Boolean(firebaseUser) || isDemoMode;
  const isAdmin =
    Boolean(firebaseUser) &&
    (verifiedServerRole === 'admin' || profile.role === 'admin');
  const isPartner =
    Boolean(firebaseUser) &&
    (isAdmin || verifiedServerRole === 'partner' || profile.role === 'partner');

  const partnerAteliers = useMemo(
    () => (realPartners.length > 0 ? realPartners : DEMO_EXAMPLE_ATELIERS),
    [realPartners],
  );

  const emailVerificationNeeded = Boolean(firebaseUser && !firebaseUser.emailVerified);

  const value: StudioContextValue = {
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    authReady,
    firebaseUser,
    isDemoMode,
    isAuthenticated,
    isPartner,
    isAdmin,
    syncingCloud,
    firestoreConnection,
    activeSection,
    setActiveSection,
    activeProjectTab,
    setActiveProjectTab,
    openProjectWorkspace,
    profile,
    session,
    startNewCreationSession,
    discardCreationSession,
    setSessionStep,
    loadDemoSessionGarments,
    upsertSessionSourceGarment,
    removeSessionSourceGarment,
    updateSessionGarmentPanel,
    updateSessionBodyMeasurements,
    setSessionSaveBodyToProfile,
    updateSessionFinalGarmentMeasurements,
    updateSessionBrief,
    setSessionProposals,
    selectSessionProposal,
    updateSessionProposal,
    acceptAndSaveSessionProposal,
    projects,
    activeProjectId,
    setActiveProjectId,
    activeProject,
    quotations,
    orders,
    notifications,
    creditTransactions,
    realPartners,
    partnerAteliers,
    platformConfig,
    toast,
    clearToast,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    emailVerificationNeeded,
    resendVerificationEmail,
    enterDemoMode,
    exitDemoToAuth,
    pendingAuthMode,
    clearPendingAuthMode,
    signOutUser,
    saveProject,
    removeProject,
    toggleFavoriteProject,
    savePartnerProfile,
    submitPartnerQuote,
    applyAtelierApproval,
    requestQuotation,
    approveQuotation,
    advanceOrderStatus,
    updateProfile,
    grantAiProcessingConsent,
    updatePlatformConfig,
    recordLocalCreditUsage,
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
