import React, { useState } from 'react';
import { X, ShieldCheck, ArrowRight } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const { t, language, signInWithGoogle, enterDemoMode } = useStudio();
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleGoogle = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = () => {
    enterDemoMode();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-[#FAF8F5] border border-[#E5DFD5] max-w-md w-full p-8 relative space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="absolute top-5 right-5 p-2 text-[#5C564F] hover:text-[#141413] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-2 pr-6">
          <p className="font-editorial text-sm tracking-[0.16em] text-[#8C7355]">{t.brand}</p>
          <h2 id="auth-modal-title" className="font-editorial text-3xl text-[#141413] font-normal">
            {t.auth.signInTitle}
          </h2>
          <p className="text-sm text-[#5C564F] leading-relaxed">{t.auth.signInSubtitle}</p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full py-3.5 px-5 bg-[#141413] text-[#FAF8F5] text-sm font-medium hover:bg-[#2B2A27] transition-colors flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer"
          >
            <span>{loading ? t.common.loading : t.auth.continueWithGoogle}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleDemo}
            className="w-full py-3 px-5 border border-[#141413] text-[#141413] text-sm font-medium hover:bg-[#F2EDE6] transition-colors cursor-pointer"
          >
            {t.auth.continueDemoMode}
          </button>
        </div>

        <div className="pt-4 border-t border-[#E5DFD5] space-y-2 text-xs text-[#5C564F]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
            <p>{t.auth.passwordRecoveryNote}</p>
          </div>
          <p>
            {language === 'en'
              ? 'Only designs you explicitly accept are saved to your account. Original source garment photographs are never stored permanently.'
              : 'Apenas as criações que aceitares explicitamente são guardadas na tua conta. As fotografias originais das peças nunca ficam armazenadas permanentemente.'}
          </p>
        </div>
      </div>
    </div>
  );
};
