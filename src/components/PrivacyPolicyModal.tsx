import React, { useEffect } from 'react';
import { X, ShieldCheck, Lock, Database, Trash2, Sparkles } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ open, onClose }) => {
  const { language, t } = useStudio();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEn = language === 'en';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D1C19]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FDFBF7] border border-[#E3DBD0] rounded-2xl shadow-xl max-w-2xl w-full max-h-[88vh] flex flex-col relative overflow-hidden">
        <div className="px-7 py-5 border-b border-[#E3DBD0] bg-[#F7F3EC] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="font-editorial text-xs tracking-[0.18em] text-[#7F6B4E]">{t.brand}</p>
            <h2
              id="privacy-policy-title"
              className="font-editorial text-2xl sm:text-3xl text-[#1D1C19] font-normal"
            >
              {isEn ? 'Privacy Policy & GDPR Notice' : 'Política de Privacidade e RGPD'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5F5950] hover:text-[#1D1C19] hover:bg-[#EFE9DE] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3A4222]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-7 py-6 space-y-6 text-sm text-[#4A453E] leading-relaxed">
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D1C19]">
              <Lock className="w-4 h-4 text-[#2F5A3B]" />
              <span>
                {isEn
                  ? '1. Temporary Source Garment Photographs'
                  : '1. Fotografias Temporárias das Peças de Origem'}
              </span>
            </h3>
            <p>
              {isEn
                ? 'Photographs you upload of your existing clothes live strictly in temporary browser memory (React state / Object URLs) during your active creation session. Atelier Reverie does not store original source garment photographs in Firestore, Firebase Storage, localStorage, or IndexedDB. When you accept a project, discard the session, or close the tab, those temporary references are cleared and revoked immediately.'
                : 'As fotografias que carrega das suas peças de roupa existem exclusivamente na memória temporária do navegador (estado React / Object URLs) durante a sessão de criação ativa. O Atelier Reverie não guarda fotografias originais de peças de origem no Firestore, Firebase Storage, localStorage ou IndexedDB. Quando aceita um projeto, descarta a sessão ou fecha o separador, essas referências temporárias são limpas e revogadas imediatamente.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D1C19]">
              <Sparkles className="w-4 h-4 text-[#6B7349]" />
              <span>
                {isEn
                  ? '2. Internal Proprietary Processing (Zero External AI)'
                  : '2. Processamento Interno Proprietário (Sem IA Externa)'}
              </span>
            </h3>
            <p>
              {isEn
                ? 'Atelier Reverie performs visual color/contrast analysis, textile recovery calculations, feasibility-driven design reasoning, and procedural preview rendering entirely inside the Atelier Reverie application. No source garment photographs or design briefs are transmitted to third-party generative AI APIs or external image-generation services.'
                : 'O Atelier Reverie executa a análise visual de cor/contraste, os cálculos de recuperação têxtil, o raciocínio de design controlado por viabilidade e as pré-visualizações procedimentais integralmente dentro da própria aplicação Atelier Reverie. Nenhuma fotografia de origem nem especificação de design é enviada para APIs de IA generativa de terceiros ou serviços externos de geração de imagem.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D1C19]">
              <Database className="w-4 h-4 text-[#3A4222]" />
              <span>
                {isEn
                  ? '3. What Is Stored When You Explicitly Accept a Project'
                  : '3. O Que Fica Guardado Quando Aceita um Projeto'}
              </span>
            </h3>
            <p>
              {isEn
                ? 'Only when you explicitly accept and save a creation do we store sanitized project metadata in Firebase Firestore: design brief, chosen proposal, text/numeric material summaries, optional body/garment measurements you chose to keep, feasibility reports, cost estimates, quotations, and orders. A procedural preview visual is uploaded to Firebase Storage ONLY if you tick the separate visual-saving consent box.'
                : 'Apenas quando aceita e guarda explicitamente uma criação armazenamos os metadados higienizados do projeto no Firebase Firestore: especificações de design, proposta escolhida, resumos textuais/numéricos de materiais, medidas opcionais que decidiu guardar, relatórios de viabilidade, estimativas de custo, orçamentos e encomendas. Uma pré-visualização procedimental só é enviada para o Firebase Storage se assinalar a opção separada de consentimento para guardar o visual.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D1C19]">
              <ShieldCheck className="w-4 h-4 text-[#2F5A3B]" />
              <span>
                {isEn ? '4. Your GDPR Rights (EU 2016/679)' : '4. Os Seus Direitos ao Abrigo do RGPD (UE 2016/679)'}
              </span>
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#5F5950]">
              <li>
                {isEn
                  ? 'Explicit consent & withdrawal: manage GDPR and local visual analysis consent anytime in Account.'
                  : 'Consentimento explícito e revogação: gira os consentimentos de RGPD e análise visual local a qualquer momento em Conta.'}
              </li>
              <li>
                {isEn
                  ? 'Data portability (Art. 20): export all your profile, projects, quotations, and orders as JSON.'
                  : 'Portabilidade de dados (Art.º 20.º): exporte o seu perfil, projetos, orçamentos e encomendas em formato JSON.'}
              </li>
              <li>
                {isEn
                  ? 'Right to erasure (Art. 17): delete your Firestore records, accepted Storage visuals, and Firebase Auth account directly from Account (with clear reporting if re-authentication is required).'
                  : 'Direito ao apagamento (Art.º 17.º): elimine os seus registos no Firestore, visuais aceites no Storage e conta Firebase Auth diretamente em Conta (com indicação clara caso seja necessária nova autenticação).'}
              </li>
            </ul>
          </section>

          <div className="bg-[#EFE9DE]/70 border border-[#E3DBD0] rounded-xl p-4 flex items-start gap-3 text-xs text-[#5F5950]">
            <Trash2 className="w-4 h-4 text-[#7F6B4E] shrink-0 mt-0.5" />
            <p>
              {isEn
                ? 'Zero external AI transmission: source garment images are analyzed strictly in your browser memory and purged on discard or save.'
                : 'Zero transmissão para IA externa: as fotografias das peças são analisadas apenas na memória do seu navegador e apagadas ao descartar ou guardar.'}
            </p>
          </div>
        </div>

        <div className="px-7 py-4 border-t border-[#E3DBD0] bg-[#F7F3EC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#3A4222] text-[#FAF7F2] text-xs font-medium hover:bg-[#2E351A] transition-colors cursor-pointer"
          >
            {isEn ? 'Understood' : 'Compreendi'}
          </button>
        </div>
      </div>
    </div>
  );
};
