import type { DesignProject, Language, Order, Quotation } from '../types/studio';

export interface AuthValidationResult {
  valid: boolean;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSignInForm(params: {
  email: string;
  password: string;
  language: Language;
}): AuthValidationResult {
  const isEn = params.language === 'en';
  const email = params.email.trim();
  const password = params.password;

  if (!email) {
    return {
      valid: false,
      error: isEn ? 'Please enter your email address.' : 'Introduza o seu endereço de email.',
    };
  }
  if (!EMAIL_REGEX.test(email)) {
    return {
      valid: false,
      error: isEn ? 'Please enter a valid email address.' : 'Introduza um endereço de email válido.',
    };
  }
  if (!password || password.length < 6) {
    return {
      valid: false,
      error: isEn
        ? 'Password must contain at least 6 characters.'
        : 'A palavra-passe deve ter pelo menos 6 caracteres.',
    };
  }
  return { valid: true };
}

export function validateSignUpForm(params: {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
  language: Language;
}): AuthValidationResult {
  const isEn = params.language === 'en';
  const name = params.displayName.trim();
  if (name.length < 2) {
    return {
      valid: false,
      error: isEn
        ? 'Please enter your name (at least 2 characters).'
        : 'Introduza o seu nome (pelo menos 2 caracteres).',
    };
  }

  const base = validateSignInForm({
    email: params.email,
    password: params.password,
    language: params.language,
  });
  if (!base.valid) return base;

  if (params.password !== params.confirmPassword) {
    return {
      valid: false,
      error: isEn
        ? 'Passwords do not match. Please verify both fields.'
        : 'As palavras-passe não coincidem. Verifique ambos os campos.',
    };
  }

  return { valid: true };
}

export function validatePasswordResetForm(params: {
  email: string;
  language: Language;
}): AuthValidationResult {
  const isEn = params.language === 'en';
  const email = params.email.trim();
  if (!email || !EMAIL_REGEX.test(email)) {
    return {
      valid: false,
      error: isEn
        ? 'Enter the email address associated with your account.'
        : 'Introduza o endereço de email associado à sua conta.',
    };
  }
  return { valid: true };
}

export function mapFirebaseAuthError(
  code: string | undefined,
  fallbackMessage: string | undefined,
  language: Language,
): string {
  const isEn = language === 'en';
  const normalized = String(code || '').toLowerCase();

  switch (normalized) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return isEn
        ? 'Invalid email or password. Check your details or reset your password.'
        : 'Email ou palavra-passe incorretos. Verifique os dados ou recupere a palavra-passe.';
    case 'auth/email-already-in-use':
      return isEn
        ? 'An account already exists with this email. Try signing in instead.'
        : 'Já existe uma conta registada com este email. Experimente iniciar sessão.';
    case 'auth/weak-password':
      return isEn
        ? 'Choose a stronger password with at least 6 characters.'
        : 'Escolha uma palavra-passe mais segura com pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return isEn ? 'The email address format is invalid.' : 'O formato do endereço de email é inválido.';
    case 'auth/too-many-requests':
      return isEn
        ? 'Too many attempts. Please wait a few moments before trying again.'
        : 'Demasiadas tentativas. Aguarde alguns instantes antes de tentar novamente.';
    case 'auth/operation-not-allowed':
      return isEn
        ? 'Email/password sign-in is not yet enabled in this Firebase project. Enable Email/Password in Firebase Console → Authentication → Sign-in method, or sign in with Google.'
        : 'O acesso por email e palavra-passe ainda não está ativo neste projeto Firebase. Ative Email/Password na Consola Firebase → Authentication → Sign-in method, ou entre com Google.';
    case 'auth/popup-blocked':
      return isEn
        ? 'The Google sign-in popup was blocked by your browser. Allow popups or sign in with email.'
        : 'A janela de início de sessão Google foi bloqueada pelo navegador. Permita popups ou entre com email.';
    case 'auth/popup-closed-by-user':
      return isEn
        ? 'Google sign-in was cancelled before completing.'
        : 'O início de sessão com Google foi cancelado antes de concluir.';
    case 'auth/unauthorized-domain':
      return isEn
        ? 'This domain is not authorized in Firebase Authentication yet. Add it in Firebase Console → Authentication → Authorized domains, or explore Demo Mode.'
        : 'Este domínio ainda não está autorizado no Firebase Authentication. Adicione-o na Consola Firebase → Authentication → Domínios autorizados, ou explore o Modo Demo.';
    default:
      return (
        fallbackMessage ||
        (isEn
          ? 'Authentication could not be completed. Please try again.'
          : 'Não foi possível concluir a autenticação. Tente novamente.')
      );
  }
}

export type ProjectLifecycleFilter = 'all' | 'in_progress' | 'completed' | 'favorites';
export type ProjectLifecycleBadge = 'in_progress' | 'awaiting_quote' | 'completed';
export type ProjectSortOrder = 'recent' | 'oldest' | 'title';

export function classifyProjectLifecycleStatus(
  project: DesignProject,
  quotations: Quotation[],
  orders: Order[],
): ProjectLifecycleBadge {
  const projOrders = orders.filter((o) => o.projectId === project.id);
  if (
    projOrders.some((o) => o.productionStatus === 'delivered' || o.productionStatus === 'shipped') ||
    project.validationStage === 'production_ready'
  ) {
    return 'completed';
  }
  const projQuotes = quotations.filter((q) => q.projectId === project.id);
  if (
    projQuotes.some(
      (q) =>
        q.status === 'requested' ||
        q.status === 'awaiting_atelier_response' ||
        q.status === 'quoted',
    )
  ) {
    return 'awaiting_quote';
  }
  return 'in_progress';
}

export function filterAndSortProjects(params: {
  projects: DesignProject[];
  quotations: Quotation[];
  orders: Order[];
  filter: ProjectLifecycleFilter;
  query: string;
  sort: ProjectSortOrder;
}): DesignProject[] {
  const { projects, quotations, orders, filter, query, sort } = params;
  const q = query.trim().toLowerCase();

  const filtered = projects.filter((proj) => {
    const lifecycle = classifyProjectLifecycleStatus(proj, quotations, orders);
    if (filter === 'in_progress' && lifecycle === 'completed') return false;
    if (filter === 'completed' && lifecycle !== 'completed') return false;
    if (filter === 'favorites' && !proj.isFavorite) return false;

    if (q) {
      const hay = [
        proj.title,
        proj.brief.targetCategory,
        proj.brief.targetCutLabel,
        ...proj.sourceMaterials.map((m) => `${m.name} ${m.fabricType} ${m.category}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'title') {
      return a.title.localeCompare(b.title);
    }
    const ta = new Date(a.updatedAt || a.createdAt).getTime() || 0;
    const tb = new Date(b.updatedAt || b.createdAt).getTime() || 0;
    return sort === 'oldest' ? ta - tb : tb - ta;
  });
}
