# Atelier Reverie — AI Fashion Upcycling Studio

Plataforma comercial de moda circular assistida por Inteligência Artificial que transforma peças de vestuário existentes em novas criações tecnicamente validadas, com decomposição têxtil por painel, otimização geométrica de corte 2D, moldes técnicos, estimativa de custos (DIY vs. Ateliê) e acompanhamento de produção em ateliês parceiros.

- **Idioma principal**: Português de Portugal (`pt-PT`) com suporte integral a Inglês (`en`).
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4.
- **Backend**: Express (`server.ts`) com rotas server-side para a API Gemini (`@google/genai`).
- **Base de Dados e Autenticação**: Firebase Authentication (Google), Cloud Firestore e Firebase Storage.

---

## 1. Publicar no GitHub

Podes publicar o projeto no GitHub diretamente através do botão **Save to GitHub / Export** do Google AI Studio ou via linha de comandos num repositório novo:

```bash
git init
git add .
git commit -m "Initial release: Atelier Reverie AI Fashion Upcycling Studio"
git branch -M main
git remote add origin https://github.com/<O-TEU-UTILIZADOR>/<NOME-DO-REPOSITORIO>.git
git push -u origin main
```

> **Segurança**: O ficheiro `.gitignore` já exclui `.env*`, `node_modules/`, `dist/` e pastas temporárias para garantir que nenhuma chave secreta (`GEMINI_API_KEY`) seja enviada para o GitHub.

---

## 2. Variáveis de Ambiente

Copia `.env.example` para `.env` em ambiente local e configura as variáveis no teu fornecedor de alojamento (Cloud Run, Render, Railway ou Fly.io):

| Variável | Descrição | Obrigatória |
| --- | --- | --- |
| `GEMINI_API_KEY` | Chave server-side da API Gemini para reconhecimento de peças e geração/refinamento de conceitos | Sim (para funções IA) |
| `APP_URL` | URL público onde a aplicação está alojada | Recomendada |
| `PORT` | Porta HTTP do servidor (por omissão `3000`) | Opcional |
| `NODE_ENV` | `production` em ambiente publicado | Sim em produção |

---

## 3. Desenvolvimento Local e Verificação

```bash
# Instalar dependências
npm install

# Executar em desenvolvimento (Express + Vite na porta 3000)
npm run dev

# Executar testes unitários dos motores têxteis, corte 2D e custos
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

## 4. Deploy Automático a partir do GitHub

Este repositório inclui:

1. **GitHub Actions (`deploy/ci-deploy.yml`)**:
   - Depois de publicares o repositório no GitHub, copia ou move `deploy/ci-deploy.yml` para `.github/workflows/ci-deploy.yml` para ativar a verificação automática em cada `push` para `main` (`npm test`, `npm run lint`, auditoria de `firestore.rules` e `npm run build`).
   - Para ativar o deploy automático para o **Google Cloud Run**, configura no repositório GitHub (*Settings → Secrets and variables → Actions*):
     - **Secret**: `GCP_SA_KEY` (JSON da conta de serviço com permissões Cloud Run Admin + Storage/Artifact Registry).
     - **Variables**: `GCP_PROJECT_ID`, `GCP_REGION` (ex.: `europe-west1`) e `APP_URL`.
2. **Container de Produção (`Dockerfile`)**:
   - Pronto para deploy direto a partir do GitHub no **Google Cloud Run**, **Render**, **Railway** ou **Fly.io** (basta ligar o repositório e definir `GEMINI_API_KEY`).
3. **Firebase (`firestore.rules`)**:
   - Antes de abrir a plataforma ao público, revê e reforça as regras em `firestore.rules` e autoriza o domínio final em *Firebase Console → Authentication → Settings → Authorized domains*.
