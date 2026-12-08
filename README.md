# Atelier Reverie — Estúdio de Moda Circular & Upcycling

Plataforma comercial de moda circular assistida por Inteligência Artificial que transforma peças de vestuário existentes em novas criações tecnicamente avaliadas, com tabelas europeias de referência (`XS`–`XXXL`), decomposição têxtil por painel, otimização geométrica de corte 2D, estimativa de custos (DIY vs. Ateliê) e fluxo de produção com ateliês parceiros.

- **Idioma principal**: Português de Portugal (`pt-PT`) com suporte completo a Inglês (`en`).
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4.
- **Backend**: Express (`server.ts`) com rotas JSON server-side para Google Gemini (`@google/genai`), verificação de tokens Firebase Admin, aprovação técnica de ateliê (`/api/atelier/approve-project`), diagnóstico de configuração (`/api/admin/config-health`) e Stripe Checkout/Webhook (`/api/payments/checkout`, `/api/payments/webhook`).
- **Base de Dados, Autenticação e Armazenamento**: Firebase Authentication (Google), Cloud Firestore e Firebase Storage (com remoção rigorosa de fotografias de origem antes de guardar projetos).

---

## 1. Arquitetura de Publicação: Full-Stack vs. GitHub Pages

| Modo de Publicação | O que funciona | O que requer backend |
| --- | --- | --- |
| **Google Cloud Run / Render / Railway (Recomendado — Full-Stack `server.ts`)** | Tudo: SPA, Motor Criativo Offline, Google Gemini em direto, geração de imagem IA (quando `GEMINI_IMAGE_MODEL` configurado), aprovação server-side de ateliê e Stripe | Servidor Node.js (`NODE_ENV=production npm start`) |
| **GitHub Pages (Apenas SPA estática)** | Interface, Motor Criativo Offline (3 propostas realistas com tecidos reais), motores de tamanho/corte/custo e Firebase client | Para IA em direto / Stripe a partir do GitHub Pages, configure `VITE_API_BASE_URL` no repositório GitHub e `ALLOWED_ORIGINS` no servidor Cloud Run |

---

## 2. Variáveis de Ambiente

Copia `.env.example` para `.env` em ambiente local e configura as variáveis secretas apenas no servidor (nunca no frontend):

| Variável | Descrição | Obrigatória |
| --- | --- | --- |
| `GEMINI_API_KEY` | Chave server-side da API Google Gemini para análise visual e geração de 3 propostas | Sim (para IA em direto) |
| `GEMINI_TEXT_MODEL` | Modelo Gemini de texto/visão estruturada (por omissão `gemini-3.1-flash-lite`) | Opcional |
| `GEMINI_IMAGE_MODEL` | Modelo Gemini de geração de imagem (opcional; sem ele o estúdio usa composição local realista) | Opcional |
| `STRIPE_SECRET_KEY` | Chave secreta Stripe para sessões Checkout reais | Opcional (sem ela devolve `503` honesto) |
| `STRIPE_WEBHOOK_SECRET` | Segredo HMAC-SHA256 de assinatura do webhook Stripe (`/api/payments/webhook`) | Opcional (obrigatório com Stripe) |
| `PARTNER_EMAILS` | Lista separada por vírgulas de emails verificados autorizados como ateliês parceiros | Opcional |
| `APP_URL` | URL público da aplicação (usado nos retornos do Stripe Checkout) | Recomendada |
| `ALLOWED_ORIGINS` | Origens CORS autorizadas se o frontend estiver separado do backend | Apenas em alojamento separado |

---

## 3. Desenvolvimento Local e Verificação

```bash
# Instalar dependências
npm install

# Executar em desenvolvimento (Express + Vite na porta 3000)
npm run dev

# Executar testes unitários dos motores de tamanhos, recuperação têxtil, corte 2D, custos e API
npm test

# Verificação de tipos TypeScript
npm run lint

# Validar regras de segurança do Cloud Firestore
npx eslint firestore.rules

# Compilar e iniciar em modo de produção
npm run build
NODE_ENV=production npm start
```

---

## 4. Configuração Externa Necessária para Produção

1. **Firebase Authorized Domains**: Em *Firebase Console → Authentication → Settings → Authorized domains*, adiciona o domínio final (ex.: `*.run.app` ou domínio próprio) para o início de sessão Google funcionar.
2. **Regras de Segurança**: Mantém `firestore.rules` e `storage.rules` sincronizadas e implementadas via Firebase CLI / AI Studio.
3. **Google Cloud Run**: Usa o `Dockerfile` incluído e define as variáveis de ambiente (`GEMINI_API_KEY`, opcionalmente `GEMINI_IMAGE_MODEL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `APP_URL`).
