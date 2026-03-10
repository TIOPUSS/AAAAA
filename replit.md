# GoVagas / VagasPro

Sistema completo de gestao de vagas e recrutamento (ATS - Applicant Tracking System).

## Estrutura do Projeto

- **client/**: Frontend React com Vite, Tailwind CSS, shadcn/ui
  - `client/src/pages/`: Paginas da aplicacao (Dashboard, Jobs, Kanban, Clients, etc.)
  - `client/src/components/`: Componentes reutilizaveis (Layout, Sidebar, TopBar, Modals)
  - `client/src/components/ui/`: Componentes shadcn/ui
  - `client/src/hooks/`: Hooks customizados
  - `client/src/lib/`: Utilitarios (queryClient, utils)
- **server/**: Backend Express.js
  - `server/routes.ts`: Todas as rotas da API (~11.4k linhas)
  - `server/storage.ts`: Interface de acesso ao banco (~7k linhas)
  - `server/db.ts`: Conexao PostgreSQL com Drizzle ORM
  - `server/baseUrl.ts`: Funcao centralizada para resolver a URL base do ambiente
  - `server/simpleAuth.ts`: Autenticacao com sessoes
  - `server/microsoftAuth.ts`: OAuth Microsoft
  - `server/emailService.ts` / `server/emailTemplates.ts`: Servico de email
  - `server/automationEngine.ts`: Motor de automacoes
  - `server/services/`: Servicos (AI Reports, Senior Integration, Secret Vault)
  - `server/scripts/`: Scripts de importacao de dados
- **shared/**: Schema compartilhado (Drizzle + Zod)
  - `shared/schema.ts`: Definicao de todas as tabelas (~1.9k linhas)
  - `shared/constants.ts`: Constantes do sistema
- **scripts/**: Scripts de seed e criacao de dados

## Banco de Dados

- PostgreSQL via Replit (DATABASE_URL)
- ~59 tabelas incluindo: users, jobs, companies, clients, candidates, applications, kanban, automations, etc.
- Dump importado: `heliumdb_FULL_20260301_004136.sql`

## Configuracao de Ambiente (URLs Modulares)

A aplicacao usa `server/baseUrl.ts` como ponto central para resolver URLs.
Prioridade de resolucao:
1. `APP_BASE_URL` (variavel de ambiente - producao)
2. `REPLIT_DOMAINS` (automatico no deploy Replit)
3. `REPLIT_DEV_DOMAIN` (automatico no dev Replit)
4. `req.headers.host` (detecta do request HTTP)
5. `localhost:PORT` (fallback local)

Todas as APIs, emails, callbacks OAuth e documentacao usam essa funcao.
Credenciais da API Senior/SGE ficam no banco (tabela senior_integration_settings), criptografadas por organizacao.

## Dependencias Principais

- Express, Drizzle ORM, PostgreSQL (pg)
- React, Wouter, TanStack Query, shadcn/ui, Tailwind CSS
- bcrypt, multer, exceljs, pdfkit, openai, mssql
- framer-motion, recharts, lucide-react

## Comandos

- `npm run dev`: Inicia servidor de desenvolvimento (Express + Vite)
- `npm run build`: Build de producao
- `npm run db:push`: Sincroniza schema Drizzle com banco
