import React from 'react';
import { X, ShieldCheck, Lock, Database, Trash2, Sparkles } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ open, onClose }) => {
  const { language, t } = useStudio();
  if (!open) return null;

  const isEn = language === 'en';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
    >
      <div className="bg-[#FAF8F5] border border-[#E5DFD5] max-w-2xl w-full max-h-[88vh] flex flex-col relative">
        <div className="px-7 py-5 border-b border-[#E5DFD5] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="font-editorial text-xs tracking-[0.16em] text-[#8C7355]">{t.brand}</p>
            <h2
              id="privacy-policy-title"
              className="font-editorial text-2xl sm:text-3xl text-[#141413] font-normal"
            >
              {isEn ? 'Privacy Policy & GDPR Notice' : 'Política de Privacidade e RGPD'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-2 text-[#5C564F] hover:text-[#141413] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-7 py-6 space-y-6 text-sm text-[#3F3B36] leading-relaxed">
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <Lock className="w-4 h-4 text-[#1B6B4A]" />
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
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <Sparkles className="w-4 h-4 text-[#8C7355]" />
              <span>
                {isEn
                  ? '2. External AI Processing (Google Gemini API)'
                  : '2. Processamento por IA Externa (API Google Gemini)'}
              </span>
            </h3>
            <p>
              {isEn
                ? 'Sending temporary photographs or design briefs to Google Gemini happens ONLY when you explicitly request live AI analysis/generation and grant explicit AI processing consent (disabled by default for every new account). Requests are proxied through our backend server without persisting source images on our server disk. Data transmitted to Google Gemini is subject to Google API terms and data handling policies; Atelier Reverie does not make unsupported guarantees about third-party provider retention beyond not persisting those images in our own systems.'
                : 'O envio de fotografias temporárias ou especificações de design para a API Google Gemini ocorre APENAS quando solicita explicitamente análise/geração por IA em direto e concede consentimento expresso para processamento por IA (desativado por defeito em todas as contas novas). Os pedidos passam pelo nosso servidor backend sem gravar imagens de origem em disco. Os dados transmitidos à Google Gemini regem-se pelos termos e políticas de tratamento da Google; o Atelier Reverie não faz promessas infundadas sobre políticas de retenção de terceiros além de não armazenar essas imagens nos seus próprios sistemas.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <Database className="w-4 h-4 text-[#141413]" />
              <span>
                {isEn
                  ? '3. What Is Stored When You Explicitly Accept a Project'
                  : '3. O Que Fica Guardado Quando Aceita um Projeto'}
              </span>
            </h3>
            <p>
              {isEn
                ? 'Only when you explicitly accept and save a creation do we store sanitized project metadata in Firebase Firestore: design brief, chosen proposal, text/numeric material summaries, optional body/garment measurements you chose to keep, feasibility reports, cost estimates, quotations, and orders. An AI-generated concept visual is uploaded to Firebase Storage ONLY if you tick the separate visual-saving consent box.'
                : 'Apenas quando aceita e guarda explicitamente uma criação armazenamos os metadados higienizados do projeto no Firebase Firestore: especificações de design, proposta escolhida, resumos textuais/numéricos de materiais, medidas opcionais que decidiu guardar, relatórios de viabilidade, estimativas de custo, orçamentos e encomendas. Um visual gerado por IA só é enviado para o Firebase Storage se assinalar a opção separada de consentimento para guardar a imagem gerada.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <ShieldCheck className="w-4 h-4 text-[#1B6B4A]" />
              <span>
                {isEn ? '4. Your GDPR Rights (EU 2016/679)' : '4. Os Seus Direitos ao Abrigo do RGPD (UE 2016/679)'}
              </span>
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#5C564F]">
              <li>
                {isEn
                  ? 'Explicit consent & withdrawal: manage GDPR and AI processing consent anytime in Account.'
                  : 'Consentimento explícito e revogação: gira os consentimentos de RGPD e processamento IA a qualquer momento em Conta.'}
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

          <div className="bg-white border border-[#E5DFD5] p-4 flex items-start gap-3 text-xs text-[#5C564F]">
            <Trash2 className="w-4 h-4 text-[#8C7355] shrink-0 mt-0.5" />
            <p>
              {isEn
                ? 'Offline creative mode runs entirely inside your browser without transmitting photos to external servers.'
                : 'O modo criativo offline corre integralmente no seu navegador sem enviar fotografias para servidores externos.'}
            </p>
          </div>
        </div>

        <div className="px-7 py-4 border-t border-[#E5DFD5] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium hover:bg-[#2B2A27] cursor-pointer"
          >
            {isEn ? 'Understood' : 'Compreendi'}
          </button>
        </div>
      </div>
    </div>
  );
};
