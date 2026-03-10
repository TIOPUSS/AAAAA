import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Key, Copy, Trash2, Ban, Plus, FileText, Shield, Code, ArrowDown, CheckCircle, AlertTriangle, Globe, Zap, Server, Lock, BookOpen, Terminal, Activity, Search, Building2, Clock, Hash, Eye, ChevronRight, Download, EyeOff, Save, LogIn, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface AdminApiKey {
  id: string;
  name: string;
  organizationId: string;
  organizationName: string;
  isActive: boolean;
  lastUsedAt: string | null;
  permissions: string[];
  createdAt: string;
}

interface Organization {
  id: string;
  name: string;
}

const ALL_PERMISSIONS = [
  { key: "read:jobs", label: "Ler Vagas", description: "Listar e consultar vagas", group: "Vagas" },
  { key: "write:jobs", label: "Criar/Editar Vagas", description: "Criar, editar e atualizar status de vagas", group: "Vagas" },
  { key: "read:applications", label: "Ler Candidaturas", description: "Listar e consultar candidaturas", group: "Candidaturas" },
  { key: "write:applications", label: "Criar Candidaturas", description: "Registrar novas candidaturas", group: "Candidaturas" },
  { key: "read:companies", label: "Ler Empresas", description: "Listar empresas da organização", group: "Dados Auxiliares" },
  { key: "read:clients", label: "Ler Clientes", description: "Listar clientes da organização", group: "Dados Auxiliares" },
  { key: "read:professions", label: "Ler Profissões", description: "Listar profissões/cargos", group: "Dados Auxiliares" },
  { key: "read:cost-centers", label: "Ler Centros de Custo", description: "Listar centros de custo", group: "Dados Auxiliares" },
];

const PERMISSION_GROUPS = [...new Set(ALL_PERMISSIONS.map(p => p.group))];

function buildEndpoints(baseUrl: string, permissions: string[]) {
  const eps: any[] = [];

  eps.push({
    id: "health",
    method: "GET",
    path: "/api/external/health",
    title: "Health Check",
    description: "Verifica se a API está online e operacional. Não requer autenticação.",
    permission: null,
    response: `{
  "status": "ok",
  "service": "GoVagas External API",
  "version": "1.0.0",
  "timestamp": "2026-01-01T00:00:00.000Z"
}`,
    curl: `curl ${baseUrl}/api/external/health`,
  });

  eps.push({
    id: "me",
    method: "GET",
    path: "/api/external/me",
    title: "Informações da Chave",
    description: "Retorna as informações e permissões da chave de API utilizada.",
    permission: null,
    response: `{
  "keyId": "uuid",
  "keyName": "Integração SG3",
  "organization": { "id": "uuid", "name": "Minha Empresa" },
  "permissions": ["read:jobs", "write:jobs"],
  "isActive": true,
  "expiresAt": null,
  "lastUsedAt": "2026-01-01T00:00:00Z"
}`,
    curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/me`,
  });

  if (permissions.includes("read:jobs")) {
    eps.push({
      id: "list-jobs",
      method: "GET",
      path: "/api/external/jobs",
      title: "Listar Vagas",
      description: "Retorna todas as vagas da organização com paginação e filtros opcionais.",
      permission: "read:jobs",
      params: [
        { name: "status", type: "string", required: false, desc: "Filtrar por status da vaga (ex: aberto, em_recrutamento)" },
        { name: "companyId", type: "string", required: false, desc: "Filtrar por ID da empresa" },
        { name: "clientId", type: "string", required: false, desc: "Filtrar por ID do cliente" },
        { name: "page", type: "number", required: false, desc: "Número da página (padrão: 1)" },
        { name: "limit", type: "number", required: false, desc: "Itens por página (padrão: 20, máx: 100)" },
      ],
      response: `{
  "jobs": [{
    "id": "uuid",
    "jobCode": "V-0001",
    "title": "Operador de Produção",
    "description": "Descrição da vaga...",
    "status": "em_recrutamento",
    "contractType": "clt",
    "vacancyQuantity": 3,
    "salaryMin": "2500.00",
    "city": "Betim",
    "state": "MG",
    "admissionDate": "2026-03-01T00:00:00Z",
    "openingReason": "aumento_quadro",
    "purchaseOrder": "PO-2026-001",
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-10T00:00:00Z",
    "profession": { "id": "uuid", "name": "Operador de Produção" },
    "company": { "id": "uuid", "name": "Empresa ABC" }
  }],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3
  }
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  "${baseUrl}/api/external/jobs?status=em_recrutamento&page=1&limit=10"`,
    });

    eps.push({
      id: "get-job",
      method: "GET",
      path: "/api/external/jobs/:jobId",
      title: "Detalhes da Vaga",
      description: "Retorna todos os detalhes de uma vaga específica, incluindo contagem de candidatos. O :jobId na URL pode ser o ID interno ou o número da PO (Purchase Order).",
      permission: "read:jobs",
      response: `{
  "id": "uuid",
  "jobCode": "V-0001",
  "title": "Operador de Produção",
  "description": "Descrição completa da vaga...",
  "requirements": "Requisitos...",
  "status": "em_recrutamento",
  "contractType": "clt",
  "jobType": "produtiva",
  "openingReason": "aumento_quadro",
  "vacancyQuantity": 3,
  "salaryMin": "2500.00",
  "bonus": "500.00",
  "specifications": "Especificações...",
  "openingDate": "2026-01-01T00:00:00Z",
  "admissionDate": "2026-03-01T00:00:00Z",
  "purchaseOrder": "PO-2026-001",
  "city": "Betim",
  "state": "MG",
  "externalSystemId": "SG3-12345",
  "externalSystemName": "SG3",
  "applicationsCount": 12,
  "company": { "id": "uuid", "name": "Empresa ABC" },
  "client": { "id": "uuid", "name": "VALLOUREC" },
  "profession": { "id": "uuid", "name": "Operador de Produção" },
  "costCenter": { "id": "uuid", "name": "Betim" },
  "division": { "id": "uuid", "name": "Supply" },
  "createdAt": "2026-01-01T00:00:00Z",
  "updatedAt": "2026-01-10T00:00:00Z"
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/jobs/JOB_ID`,
    });

    eps.push({
      id: "list-job-statuses",
      method: "GET",
      path: "/api/external/job-statuses",
      title: "Listar Statuses de Vaga",
      description: "Retorna todos os statuses de vaga configurados para a organização. Use os valores do campo 'key' nos endpoints de criação e atualização de status.",
      permission: "read:jobs",
      response: `{
  "statuses": [
    { "key": "aberto", "label": "Aberto", "color": "#3B82F6", "isFinal": false },
    { "key": "em_recrutamento", "label": "Em Recrutamento", "color": "#F59E0B", "isFinal": false },
    { "key": "concluida", "label": "Concluída", "color": "#10B981", "isFinal": true },
    { "key": "cancelada", "label": "Cancelada", "color": "#EF4444", "isFinal": true }
  ],
  "total": 4
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/job-statuses`,
    });
  }

  if (permissions.includes("write:jobs")) {
    eps.push({
      id: "create-job",
      method: "POST",
      path: "/api/external/jobs",
      title: "Criar Vaga",
      description: "Cria uma nova vaga no sistema. Se a API key já tem empresa e cliente vinculados, esses campos são preenchidos automaticamente.",
      permission: "write:jobs",
      body: [
        { name: "title", type: "string", required: true, desc: "Título da vaga (função)" },
        { name: "companyId", type: "string", required: false, desc: "ID da empresa — preenchido automaticamente se a API key já tem empresa vinculada" },
        { name: "clientId", type: "string", required: false, desc: "ID do cliente — preenchido automaticamente se a API key já tem cliente vinculado" },
        { name: "purchaseOrder", type: "string", required: true, desc: "Número da PO (Purchase Order)" },
        { name: "salaryMin", type: "string", required: true, desc: "Salário (ex: \"2500.00\")" },
        { name: "profession", type: "string", required: true, desc: "Nome do cargo (ex: \"Operador de Produção\") — criado automaticamente se não existir" },
        { name: "costCenter", type: "string", required: true, desc: "Nome do Estabelecimento / Centro de Custo (ex: \"Betim\", \"Contagem\")" },
        { name: "city", type: "string", required: true, desc: "Cidade (ex: \"Betim\")" },
        { name: "state", type: "string", required: true, desc: "Estado - 2 letras (ex: \"MG\")" },
        { name: "admissionDate", type: "string", required: true, desc: "Data de admissão ISO 8601 (ex: \"2026-03-01\")" },
        { name: "bonus", type: "string", required: false, desc: "Variável / Bonificação (ex: \"500.00\") — opcional, enviado quando houver" },
        { name: "divisionId", type: "string", required: true, desc: "Diretoria / Divisão (ex: Supply, Comercial)" },
        { name: "openingReason", type: "enum", required: true, desc: "Motivo: substituicao | aumento_quadro" },
        { name: "description", type: "string", required: false, desc: "Descrição detalhada da vaga" },
        { name: "requirements", type: "string", required: false, desc: "Requisitos para a vaga" },
        { name: "location", type: "string", required: false, desc: "Localização (preenchido auto: cidade - estado)" },
        { name: "department", type: "string", required: false, desc: "Departamento" },
        { name: "contractType", type: "enum", required: false, desc: "clt | temporario | pj | intermitente (padrão: clt)" },
        { name: "jobType", type: "enum", required: false, desc: "produtiva | improdutiva (padrão: produtiva)" },
        { name: "vacancyQuantity", type: "number", required: false, desc: "Quantidade de vagas (padrão: 1)" },
        { name: "specifications", type: "string", required: false, desc: "Especificações adicionais" },
        { name: "replacementEmployeeName", type: "string", required: false, desc: "Nome do colaborador substituído (quando motivo = substituicao)" },
        { name: "externalSystemId", type: "string", required: false, desc: "ID da vaga no sistema de origem" },
        { name: "externalSystemName", type: "string", required: false, desc: "Nome do sistema de origem (ex: SG3, SAP)" },
      ],
      response: `{
  "success": true,
  "job": {
    "id": "uuid",
    "jobCode": "V-0042",
    "title": "Operador de Produção",
    "status": "aberto",
    "companyId": "uuid",
    "clientId": "uuid",
    "professionId": "uuid",
    "costCenterId": "uuid",
    "costCenter": "Betim",
    "divisionId": "uuid",
    "city": "Betim",
    "state": "MG",
    "salaryMin": "2500.00",
    "bonus": "500.00",
    "admissionDate": "2026-03-01T00:00:00Z",
    "openingReason": "aumento_quadro",
    "purchaseOrder": "PO-2026-001",
    "externalSystemId": "SG3-12345",
    "externalSystemName": "SG3",
    "createdAt": "2026-01-01T00:00:00Z"
  }
}`,
      curl: `curl -X POST \\\n  -H "X-API-Key: SUA_CHAVE" \\\n  -H "Content-Type: application/json" \\\n  -d '{
    "title": "Operador de Produção",
    "purchaseOrder": "PO-2026-001",
    "salaryMin": "2500.00",
    "profession": "Operador de Produção",
    "costCenter": "Betim",
    "city": "Betim",
    "state": "MG",
    "admissionDate": "2026-03-01",
    "bonus": "500.00",
    "divisionId": "uuid-da-divisao",
    "openingReason": "aumento_quadro",
    "externalSystemName": "SG3"
  }' \\\n  ${baseUrl}/api/external/jobs`,
    });

    eps.push({
      id: "update-job",
      method: "PATCH",
      path: "/api/external/jobs/:jobId",
      title: "Atualizar Vaga",
      description: "Atualiza dados de uma vaga existente. Envie apenas os campos que deseja alterar. O :jobId na URL pode ser o ID interno ou o número da PO (Purchase Order).",
      permission: "write:jobs",
      body: [
        { name: "title", type: "string", required: false, desc: "Novo título" },
        { name: "description", type: "string", required: false, desc: "Nova descrição" },
        { name: "requirements", type: "string", required: false, desc: "Novos requisitos" },
        { name: "location", type: "string", required: false, desc: "Nova localização" },
        { name: "city", type: "string", required: false, desc: "Nova cidade" },
        { name: "state", type: "string", required: false, desc: "Novo estado (2 letras)" },
        { name: "salaryMin", type: "string", required: false, desc: "Novo salário mínimo" },
        { name: "bonus", type: "string", required: false, desc: "Nova bonificação/variável" },
        { name: "vacancyQuantity", type: "number", required: false, desc: "Nova quantidade" },
        { name: "admissionDate", type: "string", required: false, desc: "Nova data de admissão (ISO 8601)" },
        { name: "specifications", type: "string", required: false, desc: "Novas especificações" },
        { name: "contractType", type: "enum", required: false, desc: "clt | temporario | pj | intermitente" },
        { name: "jobType", type: "enum", required: false, desc: "produtiva | improdutiva" },
        { name: "department", type: "string", required: false, desc: "Novo departamento" },
        { name: "purchaseOrder", type: "string", required: false, desc: "Nova PO" },
        { name: "externalSystemId", type: "string", required: false, desc: "Novo ID no sistema externo" },
        { name: "externalSystemName", type: "string", required: false, desc: "Novo nome do sistema externo" },
      ],
      response: `{
  "success": true,
  "job": {
    "id": "uuid",
    "jobCode": "V-0042",
    "title": "Título Atualizado",
    "status": "em_recrutamento",
    "updatedAt": "2026-01-15T00:00:00Z"
  }
}`,
      curl: `curl -X PATCH \\\n  -H "X-API-Key: SUA_CHAVE" \\\n  -H "Content-Type: application/json" \\\n  -d '{"title": "Título Atualizado", "vacancyQuantity": 5}' \\\n  ${baseUrl}/api/external/jobs/JOB_ID`,
    });

    eps.push({
      id: "update-job-status",
      method: "PATCH",
      path: "/api/external/jobs/:jobId/status",
      title: "Atualizar Status da Vaga",
      description: "Atualiza o status de uma vaga. Útil para sincronizar estados entre sistemas. O :jobId na URL pode ser o ID interno ou o número da PO (Purchase Order).",
      permission: "write:jobs",
      body: [
        { name: "status", type: "string", required: true, desc: "Novo status da vaga. A API valida contra os statuses configurados na organização e rejeita valores inválidos." },
      ],
      response: `{
  "success": true,
  "job": {
    "id": "uuid",
    "jobCode": "V-0042",
    "title": "Operador de Produção",
    "status": "concluida",
    "purchaseOrder": "PO-2026-001",
    "updatedAt": "2026-02-01T00:00:00Z"
  }
}`,
      curl: `curl -X PATCH \\\n  -H "X-API-Key: SUA_CHAVE" \\\n  -H "Content-Type: application/json" \\\n  -d '{"status": "em_recrutamento"}' \\\n  ${baseUrl}/api/external/jobs/JOB_ID/status`,
    });
  }

  if (permissions.includes("write:applications")) {
    eps.push({
      id: "create-application",
      method: "POST",
      path: "/api/external/applications",
      title: "Cadastrar Candidatura",
      description: "Registra uma nova candidatura para uma vaga. Se o candidato (por email) já existir, vincula a candidatura ao perfil existente.",
      permission: "write:applications",
      body: [
        { name: "jobId", type: "string", required: false, desc: "ID da vaga (obrigatório se purchaseOrder não for enviado)" },
        { name: "purchaseOrder", type: "string", required: false, desc: "Número da PO do sistema externo (alternativa ao jobId)" },
        { name: "candidate.name", type: "string", required: true, desc: "Nome completo do candidato" },
        { name: "candidate.email", type: "string", required: true, desc: "Email do candidato" },
        { name: "candidate.phone", type: "string", required: false, desc: "Telefone" },
        { name: "candidate.document", type: "string", required: false, desc: "CPF do candidato" },
        { name: "candidate.resume", type: "string", required: false, desc: "URL do currículo" },
        { name: "candidate.skills", type: "string", required: false, desc: "Habilidades" },
        { name: "candidate.experience", type: "string", required: false, desc: "Experiência" },
        { name: "coverLetter", type: "string", required: false, desc: "Carta de apresentação" },
        { name: "notes", type: "string", required: false, desc: "Observações" },
      ],
      response: `{
  "success": true,
  "application": {
    "id": "uuid",
    "jobId": "uuid",
    "candidateId": "uuid",
    "status": "applied",
    "appliedAt": "2026-01-05T00:00:00Z"
  },
  "candidate": {
    "id": "uuid",
    "name": "João da Silva",
    "email": "joao@email.com"
  }
}`,
      curl: `curl -X POST \\\n  -H "X-API-Key: SUA_CHAVE" \\\n  -H "Content-Type: application/json" \\\n  -d '{
    "purchaseOrder": "PO-2024-0035",
    "candidate": {
      "name": "João da Silva",
      "email": "joao@email.com",
      "phone": "(31) 99999-9999",
      "document": "123.456.789-00"
    }
  }' \\\n  ${baseUrl}/api/external/applications`,
    });
  }

  if (permissions.includes("read:applications")) {
    eps.push({
      id: "get-application",
      method: "GET",
      path: "/api/external/applications/:id",
      title: "Consultar Candidatura",
      description: "Retorna os dados de uma candidatura, incluindo informações do candidato e da vaga.",
      permission: "read:applications",
      response: `{
  "application": {
    "id": "uuid",
    "jobId": "uuid",
    "candidateId": "uuid",
    "status": "selected",
    "appliedAt": "2026-01-05T00:00:00Z",
    "notes": "Aprovado na entrevista técnica"
  },
  "candidate": {
    "id": "uuid",
    "name": "João da Silva",
    "email": "joao@email.com",
    "phone": "(31) 99999-9999",
    "document": "123.456.789-00"
  },
  "job": {
    "id": "uuid",
    "jobCode": "V-0042",
    "title": "Operador de Produção",
    "status": "em_recrutamento",
    "companyId": "uuid",
    "clientId": "uuid",
    "location": "Betim - MG"
  }
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/applications/APPLICATION_ID`,
    });

    eps.push({
      id: "list-job-applications",
      method: "GET",
      path: "/api/external/jobs/:jobId/applications",
      title: "Candidaturas da Vaga",
      description: "Lista todas as candidaturas de uma vaga específica com dados dos candidatos. O :jobId na URL pode ser o ID interno ou o número da PO (Purchase Order).",
      permission: "read:applications",
      response: `{
  "applications": [{
    "id": "uuid",
    "candidateId": "uuid",
    "status": "applied",
    "appliedAt": "2026-01-05T00:00:00Z",
    "candidate": {
      "id": "uuid",
      "name": "João da Silva",
      "email": "joao@email.com",
      "phone": "(31) 99999-9999"
    }
  }],
  "total": 12
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/jobs/JOB_ID/applications`,
    });
  }

  if (permissions.includes("read:companies")) {
    eps.push({
      id: "list-companies",
      method: "GET",
      path: "/api/external/companies",
      title: "Listar Empresas",
      description: "Retorna todas as empresas da organização. Use os IDs retornados ao criar vagas.",
      permission: "read:companies",
      response: `{
  "companies": [{
    "id": "uuid",
    "name": "Empresa ABC Ltda",
    "description": "Descrição da empresa",
    "website": "https://empresa.com.br",
    "createdAt": "2025-01-01T00:00:00Z"
  }],
  "total": 5
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/companies`,
    });
  }

  if (permissions.includes("read:clients")) {
    eps.push({
      id: "list-clients",
      method: "GET",
      path: "/api/external/clients",
      title: "Listar Clientes",
      description: "Retorna todos os clientes da organização. Use os IDs retornados ao criar vagas.",
      permission: "read:clients",
      response: `{
  "clients": [{
    "id": "uuid",
    "name": "VALLOUREC",
    "contactName": "Maria Silva",
    "contactEmail": "maria@vallourec.com",
    "contactPhone": "(31) 3333-3333",
    "createdAt": "2025-01-01T00:00:00Z"
  }],
  "total": 3
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/clients`,
    });
  }

  if (permissions.includes("read:professions")) {
    eps.push({
      id: "list-professions",
      method: "GET",
      path: "/api/external/professions",
      title: "Listar Profissões",
      description: "Retorna todas as profissões/cargos cadastrados na organização.",
      permission: "read:professions",
      response: `{
  "professions": [{
    "id": "uuid",
    "name": "Operador de Produção",
    "category": "Operacional",
    "isActive": true
  }],
  "total": 25
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/professions`,
    });
  }

  if (permissions.includes("read:cost-centers")) {
    eps.push({
      id: "list-cost-centers",
      method: "GET",
      path: "/api/external/cost-centers",
      title: "Listar Centros de Custo",
      description: "Retorna todos os centros de custo da organização.",
      permission: "read:cost-centers",
      response: `{
  "costCenters": [{
    "id": "uuid",
    "code": "CC-001",
    "name": "Produção Industrial",
    "divisionId": "uuid"
  }],
  "total": 10
}`,
      curl: `curl -H "X-API-Key: SUA_CHAVE" \\\n  ${baseUrl}/api/external/cost-centers`,
    });
  }

  return eps;
}

function generateDocHTML(keyName: string, orgName: string, permissions: string[], endpoints: any[], baseUrl: string) {
  const methodBadge = (method: string) => {
    const colors: Record<string, string> = { GET: '#059669', POST: '#2563eb', PATCH: '#d97706', DELETE: '#dc2626', PUT: '#7c3aed' };
    return `<span style="display:inline-block;padding:2px 10px;border-radius:4px;font-size:12px;font-weight:700;font-family:monospace;color:#fff;background:${colors[method] || '#666'}">${method}</span>`;
  };

  const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let endpointsHTML = '';
  for (const ep of endpoints) {
    let paramsTable = '';
    if (ep.params) {
      paramsTable = `<h4 style="margin:12px 0 6px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px">Parâmetros de Query</h4>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:12px"><thead><tr style="background:#f1f5f9"><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Parâmetro</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Tipo</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Obrigatório</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Descrição</th></tr></thead><tbody>
        ${ep.params.map((p: any) => `<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;color:#4f46e5">${p.name}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.type}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.required ? '<strong style="color:#dc2626">sim</strong>' : 'não'}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.desc}</td></tr>`).join('')}
        </tbody></table>`;
    }
    let bodyTable = '';
    if (ep.body) {
      bodyTable = `<h4 style="margin:12px 0 6px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px">Corpo da Requisição (JSON)</h4>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:12px"><thead><tr style="background:#f1f5f9"><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Campo</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Tipo</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Obrigatório</th><th style="text-align:left;padding:6px 8px;border:1px solid #e2e8f0">Descrição</th></tr></thead><tbody>
        ${ep.body.map((b: any) => `<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;color:#4f46e5">${b.name}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${b.type}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${b.required ? '<strong style="color:#dc2626">sim</strong>' : 'não'}</td><td style="padding:6px 8px;border:1px solid #e2e8f0">${b.desc}</td></tr>`).join('')}
        </tbody></table>`;
    }

    endpointsHTML += `
      <div style="border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px;overflow:hidden;page-break-inside:avoid">
        <div style="padding:14px 18px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;gap:10px">
          ${methodBadge(ep.method)}
          <code style="font-size:14px;color:#1e293b;font-weight:500">${ep.path}</code>
          <span style="margin-left:auto;font-size:12px;color:#94a3b8">${ep.title}</span>
        </div>
        <div style="padding:14px 18px">
          <p style="font-size:13px;color:#475569;margin:0 0 12px">${ep.description}</p>
          ${ep.permission ? `<p style="font-size:11px;color:#6b7280;margin:0 0 8px">Permissão necessária: <code style="background:#f1f5f9;padding:1px 6px;border-radius:3px;font-size:11px">${ep.permission}</code></p>` : ''}
          ${paramsTable}
          ${bodyTable}
          <h4 style="margin:12px 0 6px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px">Resposta (200 OK)</h4>
          <pre style="background:#f1f5f9;padding:12px;border-radius:6px;font-size:11px;overflow-x:auto;margin-bottom:12px;white-space:pre-wrap;word-break:break-word">${escHtml(ep.response)}</pre>
          <h4 style="margin:12px 0 6px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px">Exemplo cURL</h4>
          <pre style="background:#1e293b;color:#34d399;padding:12px;border-radius:6px;font-size:11px;overflow-x:auto;white-space:pre-wrap;word-break:break-word">${escHtml(ep.curl)}</pre>
        </div>
      </div>`;
  }

  const errorsHTML = [
    { code: '400', desc: 'Erro de validação nos dados enviados', color: '#f59e0b' },
    { code: '401', desc: 'API key inválida ou ausente', color: '#ef4444' },
    { code: '403', desc: 'Chave desativada ou sem permissão para este endpoint', color: '#f97316' },
    { code: '404', desc: 'Recurso não encontrado ou fora da organização', color: '#6b7280' },
    { code: '500', desc: 'Erro interno do servidor', color: '#374151' },
  ].map(e => `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:6px;border:1px solid #e2e8f0;margin-bottom:6px"><span style="font-family:monospace;font-weight:700;color:${e.color};min-width:35px">${e.code}</span><span style="font-size:13px;color:#475569">${e.desc}</span></div>`).join('');

  const now = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Documentação API - ${escHtml(keyName)}</title>
  <style>
    @media print {
      body { font-size: 11px; }
      .no-print { display: none !important; }
      .page-break { page-break-before: always; }
    }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 900px; margin: 0 auto; padding: 30px; color: #1e293b; line-height: 1.5; }
    h1 { font-size: 28px; margin: 0; }
    h2 { font-size: 20px; color: #1e40af; border-bottom: 2px solid #dbeafe; padding-bottom: 8px; margin-top: 32px; }
    h3 { font-size: 16px; color: #334155; }
    code { font-family: 'Fira Code', 'Cascadia Code', Consolas, monospace; }
  </style>
</head>
<body>
  <div style="background:linear-gradient(135deg,#1e40af,#4f46e5);color:#fff;padding:30px;border-radius:12px;margin-bottom:30px">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
      <div style="width:44px;height:44px;background:rgba(255,255,255,0.2);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:22px">🔗</div>
      <div>
        <h1 style="color:#fff;border:none;padding:0">GoVagas - API Externa</h1>
        <p style="margin:4px 0 0;font-size:14px;opacity:0.85">Documentação de Integração</p>
      </div>
    </div>
    <div style="display:flex;gap:20px;flex-wrap:wrap;font-size:13px;opacity:0.9">
      <span>📌 Chave: <strong>${escHtml(keyName)}</strong></span>
      <span>🏢 Organização: <strong>${escHtml(orgName)}</strong></span>
      <span>📅 Gerado em: ${now}</span>
    </div>
  </div>

  <h2>🔐 Autenticação</h2>
  <p>Todas as requisições devem incluir o header de autenticação:</p>
  <pre style="background:#1e293b;color:#34d399;padding:14px;border-radius:8px;font-size:13px">X-API-Key: SUA_CHAVE_DE_API</pre>
  <p style="font-size:13px;color:#64748b">A chave é única e vinculada à organização <strong>${escHtml(orgName)}</strong>. Nunca compartilhe em código público.</p>

  <h2>🔑 Permissões desta Chave</h2>
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px">
    ${permissions.map(p => `<span style="display:inline-block;padding:3px 10px;border-radius:20px;font-size:12px;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe">${p}</span>`).join('')}
  </div>

  <h2>📡 Base URL</h2>
  <pre style="background:#f1f5f9;padding:12px;border-radius:8px;font-size:14px;color:#1e293b">${escHtml(baseUrl)}</pre>

  <h2>📋 Endpoints Disponíveis (${endpoints.length})</h2>
  ${endpointsHTML}

  <h2>⚠️ Códigos de Erro</h2>
  ${errorsHTML}

  <div class="page-break"></div>
  <h2>🔄 Fluxo de Integração</h2>
  <p style="font-size:13px;color:#475569;margin-bottom:16px">Passo a passo para integrar seu sistema com o GoVagas:</p>
  <div style="border-left:3px solid #3b82f6;padding-left:16px;margin-bottom:24px">
    <div style="margin-bottom:14px">
      <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:#475569;color:white;text-align:center;line-height:28px;font-weight:bold;font-size:13px;margin-right:10px">1</span>
      <strong style="font-size:14px">Consultar dados auxiliares</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0 0 38px">GET /companies, /clients, /professions, /cost-centers, /job-statuses — obtenha os IDs e statuses válidos</p>
    </div>
    <div style="margin-bottom:14px">
      <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:#2563eb;color:white;text-align:center;line-height:28px;font-weight:bold;font-size:13px;margin-right:10px">2</span>
      <strong style="font-size:14px">Criar a vaga</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0 0 38px">POST /jobs — envie os dados com IDs obtidos. Vaga criada com status <code>aberto</code>. Profissões e centros de custo são resolvidos por nome.</p>
    </div>
    <div style="margin-bottom:14px">
      <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:#7c3aed;color:white;text-align:center;line-height:28px;font-weight:bold;font-size:13px;margin-right:10px">3</span>
      <strong style="font-size:14px">GoVagas processa o recrutamento</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0 0 38px">Triagem → Entrevistas → Seleção. Equipe de RH realiza o processo na plataforma.</p>
    </div>
    <div style="margin-bottom:14px">
      <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:#059669;color:white;text-align:center;line-height:28px;font-weight:bold;font-size:13px;margin-right:10px">4</span>
      <strong style="font-size:14px">Consultar candidaturas</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0 0 38px">GET /jobs/:id/applications — busque os candidatos selecionados com dados completos</p>
    </div>
    <div style="margin-bottom:14px">
      <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:#d97706;color:white;text-align:center;line-height:28px;font-weight:bold;font-size:13px;margin-right:10px">5</span>
      <strong style="font-size:14px">Atualizar status final</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0 0 38px">PATCH /jobs/:id/status — confirme admissão com status <code>concluida</code>. A API valida statuses dinamicamente.</p>
    </div>
  </div>

  <h2>🔑 Funcionalidades Importantes</h2>
  <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:14px;border-radius:8px;margin-bottom:12px">
    <h4 style="margin:0 0 6px;font-size:14px;color:#166534">📌 Purchase Order (PO) como Identificador</h4>
    <p style="font-size:12px;color:#15803d;margin:0">Em todos os endpoints que aceitam <code>:jobId</code> na URL, você pode usar tanto o UUID interno quanto o número da PO. Exemplo: <code>GET /api/external/jobs/PO-2026-001</code></p>
  </div>
  <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:14px;border-radius:8px;margin-bottom:12px">
    <h4 style="margin:0 0 6px;font-size:14px;color:#1e40af">🔄 Statuses Dinâmicos</h4>
    <p style="font-size:12px;color:#1d4ed8;margin:0">Os statuses de vaga são configuráveis por organização. Use <code>GET /api/external/job-statuses</code> para obter a lista atualizada antes de alterar statuses. Statuses com <code>isFinal: true</code> encerram a vaga.</p>
  </div>
  <div style="background:#fefce8;border:1px solid #fde68a;padding:14px;border-radius:8px;margin-bottom:12px">
    <h4 style="margin:0 0 6px;font-size:14px;color:#854d0e">🏢 Chaves com Restrição</h4>
    <p style="font-size:12px;color:#a16207;margin:0">Se a chave de API estiver vinculada a uma empresa/cliente específico, os campos <code>companyId</code> e <code>clientId</code> são preenchidos automaticamente na criação de vagas e os dados retornados são filtrados.</p>
  </div>

  <h2>💡 Boas Práticas</h2>
  <ul style="font-size:13px;color:#475569">
    <li>Sempre use HTTPS em produção</li>
    <li>Nunca exponha a chave de API em código-fonte público</li>
    <li>Antes de criar vagas, consulte <code>/api/external/companies</code>, <code>/api/external/clients</code> e <code>/api/external/job-statuses</code></li>
    <li>Envie o número da PO (Purchase Order) ao criar vagas para rastreabilidade bidirecional</li>
    <li>Use o endpoint <code>/api/external/health</code> para monitorar a disponibilidade da API</li>
    <li>Consulte <code>/api/external/me</code> para verificar permissões da sua chave</li>
    <li>Revogue chaves comprometidas imediatamente</li>
    <li>Valide os statuses com <code>/api/external/job-statuses</code> antes de enviar atualizações</li>
  </ul>

  <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center">
    GoVagas — Documentação gerada automaticamente em ${now}<br>
    Este documento é confidencial e destinado exclusivamente para uso na integração autorizada.
  </div>
</body>
</html>`;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800",
  POST: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-800",
  PATCH: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800",
  DELETE: "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-800",
  PUT: "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-400 dark:border-purple-800",
};

export default function AdminApiKeys() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(["read:jobs", "write:applications"]);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState("");
  const [expandedEndpoint, setExpandedEndpoint] = useState<string | null>(null);
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);

  // OAuth tab state
  const [oauthOrgId, setOauthOrgId] = useState("");
  const [oauthTenantId, setOauthTenantId] = useState("");
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [oauthFromEmail, setOauthFromEmail] = useState("");
  const [oauthFromName, setOauthFromName] = useState("");
  const [showOauthSecret, setShowOauthSecret] = useState(false);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const { data: apiKeys = [], isLoading } = useQuery<AdminApiKey[]>({
    queryKey: ["/api/admin/api-keys"],
  });

  const { data: organizations = [] } = useQuery<Organization[]>({
    queryKey: ["/api/organizations"],
  });

  const { data: orgCompanies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", selectedOrgId],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      const res = await fetch(`/api/companies?organizationId=${selectedOrgId}`, { credentials: "include" });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : data.companies || [];
    },
    enabled: !!selectedOrgId,
  });

  const { data: orgClients = [] } = useQuery<any[]>({
    queryKey: ["/api/clients", selectedOrgId],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      const res = await fetch(`/api/clients?organizationId=${selectedOrgId}`, { credentials: "include" });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : data.clients || [];
    },
    enabled: !!selectedOrgId,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: { name: string; organizationId: string; permissions: string[]; clientId?: string; companyId?: string }) => {
      const res = await apiRequest("POST", "/api/admin/api-keys", payload);
      return res.json();
    },
    onSuccess: (data: { key: string }) => {
      setCreatedKey(data.key);
      setNewKeyName("");
      setSelectedOrgId("");
      setSelectedClientId("");
      setSelectedCompanyId("");
      setSelectedPermissions(["read:jobs", "write:applications"]);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/api-keys"] });
      toast({ title: "Chave criada com sucesso", description: "Copie a chave antes de fechar." });
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao criar chave de API", variant: "destructive" });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("PATCH", `/api/admin/api-keys/${id}/revoke`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/api-keys"] });
      toast({ title: "Chave revogada" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("DELETE", `/api/admin/api-keys/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/api-keys"] });
      toast({ title: "Chave removida" });
    },
  });

  const handleCreate = () => {
    if (!newKeyName.trim() || !selectedOrgId) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome e selecione a organização.", variant: "destructive" });
      return;
    }
    if (selectedPermissions.length === 0) {
      toast({ title: "Permissões obrigatórias", description: "Selecione pelo menos uma permissão.", variant: "destructive" });
      return;
    }
    const effectiveClientId = selectedClientId && selectedClientId !== "__none__" ? selectedClientId : undefined;
    const effectiveCompanyId = selectedCompanyId && selectedCompanyId !== "__none__" ? selectedCompanyId : undefined;
    createMutation.mutate({
      name: newKeyName,
      organizationId: selectedOrgId,
      permissions: selectedPermissions,
      ...(effectiveClientId ? { clientId: effectiveClientId } : {}),
      ...(effectiveCompanyId ? { companyId: effectiveCompanyId } : {}),
    });
  };

  const closeCreateDialog = () => {
    setIsCreateOpen(false);
    setCreatedKey(null);
    setNewKeyName("");
    setSelectedOrgId("");
    setSelectedClientId("");
    setSelectedCompanyId("");
    setSelectedPermissions(["read:jobs", "write:applications"]);
  };

  const copyToClipboard = (value: string) => {
    navigator.clipboard.writeText(value);
    toast({ title: "Copiado!", description: "Valor copiado para a área de transferência." });
  };

  const togglePermission = (perm: string) => {
    setSelectedPermissions(prev =>
      prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
    );
  };

  const filteredKeys = apiKeys.filter(key =>
    key.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    key.organizationName.toLowerCase().includes(searchFilter.toLowerCase())
  );

  const activeKeysCount = apiKeys.filter(k => k.isActive).length;
  const revokedKeysCount = apiKeys.filter(k => !k.isActive).length;

  const selectedKey = apiKeys.find(k => k.id === selectedKeyId);
  const docEndpoints = selectedKey ? buildEndpoints(baseUrl, selectedKey.permissions || []) : [];

  const toggleEndpoint = (id: string) => {
    setExpandedEndpoint(expandedEndpoint === id ? null : id);
  };

  const downloadAsHTML = () => {
    if (!selectedKey) return;
    const html = generateDocHTML(selectedKey.name, selectedKey.organizationName, selectedKey.permissions || [], docEndpoints, baseUrl);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `API_GoVagas_${selectedKey.name.replace(/\s+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Download iniciado", description: "Documento HTML baixado com sucesso." });
  };

  const downloadAsPDF = () => {
    if (!selectedKey) return;
    const html = generateDocHTML(selectedKey.name, selectedKey.organizationName, selectedKey.permissions || [], docEndpoints, baseUrl);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({ title: "Erro", description: "Permita pop-ups para gerar o PDF.", variant: "destructive" });
      return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
    setTimeout(() => {
      try { printWindow.focus(); printWindow.print(); } catch(_) {}
    }, 1000);
    toast({ title: "PDF pronto", description: "Na janela que abriu, selecione 'Salvar como PDF' e clique em Salvar." });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Globe className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">API & Integrações</h1>
            <p className="text-sm text-muted-foreground">Gerencie chaves de acesso e documentação da API externa</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30">
          <CardContent className="pt-5 pb-4 px-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total de Chaves</p>
                <p className="text-3xl font-bold mt-1 text-blue-700 dark:text-blue-400">{apiKeys.length}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
                <Key className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30">
          <CardContent className="pt-5 pb-4 px-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Chaves Ativas</p>
                <p className="text-3xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{activeKeysCount}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/30 dark:to-orange-950/30">
          <CardContent className="pt-5 pb-4 px-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Revogadas</p>
                <p className="text-3xl font-bold mt-1 text-red-700 dark:text-red-400">{revokedKeysCount}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                <Ban className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="keys" className="space-y-4">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="keys" className="gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm">
            <Key className="h-4 w-4" />
            Chaves de API
          </TabsTrigger>
          <TabsTrigger value="docs" className="gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm">
            <BookOpen className="h-4 w-4" />
            Documentação
          </TabsTrigger>
          <TabsTrigger value="flow" className="gap-2 data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm">
            <Zap className="h-4 w-4" />
            Fluxo de Integração
          </TabsTrigger>
        </TabsList>

        {/* KEYS TAB */}
        <TabsContent value="keys" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou organização..." value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} className="pl-9 h-9 bg-background" />
            </div>
            <Button onClick={() => setIsCreateOpen(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm">
              <Plus className="w-4 h-4 mr-2" />
              Nova Chave de API
            </Button>
          </div>

          <Card className="border shadow-sm overflow-hidden">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="flex flex-col items-center gap-3">
                    <div className="animate-spin h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full" />
                    <p className="text-sm text-muted-foreground">Carregando...</p>
                  </div>
                </div>
              ) : filteredKeys.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4">
                  <div className="h-16 w-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
                    <Key className="h-8 w-8 text-muted-foreground/50" />
                  </div>
                  <p className="text-base font-medium text-muted-foreground">{searchFilter ? "Nenhuma chave encontrada" : "Nenhuma chave criada"}</p>
                  <p className="text-sm text-muted-foreground/70 mt-1">{searchFilter ? "Tente buscar com outros termos" : "Crie sua primeira chave para integrar"}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="font-semibold text-xs uppercase tracking-wider"><div className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />Organização</div></TableHead>
                      <TableHead className="font-semibold text-xs uppercase tracking-wider"><div className="flex items-center gap-1.5"><Hash className="h-3.5 w-3.5" />Nome</div></TableHead>
                      <TableHead className="font-semibold text-xs uppercase tracking-wider">Permissões</TableHead>
                      <TableHead className="font-semibold text-xs uppercase tracking-wider">Status</TableHead>
                      <TableHead className="font-semibold text-xs uppercase tracking-wider"><div className="flex items-center gap-1.5"><Activity className="h-3.5 w-3.5" />Último Uso</div></TableHead>
                      <TableHead className="text-right font-semibold text-xs uppercase tracking-wider">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredKeys.map((key) => (
                      <TableRow key={key.id} className="group">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                              <Building2 className="h-4 w-4 text-slate-500" />
                            </div>
                            <span className="font-medium text-sm">{key.organizationName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-sm bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded">{key.name}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {(key.permissions || []).slice(0, 3).map(p => (
                              <Badge key={p} variant="outline" className="text-[10px] px-1.5 py-0">{p}</Badge>
                            ))}
                            {(key.permissions || []).length > 3 && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">+{key.permissions.length - 3}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {key.isActive ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 gap-1 font-medium">
                              <CheckCircle className="w-3 h-3" />Ativa
                            </Badge>
                          ) : (
                            <Badge className="bg-red-50 text-red-700 border border-red-200 hover:bg-red-50 gap-1 font-medium">
                              <Ban className="w-3 h-3" />Revogada
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {key.lastUsedAt ? format(new Date(key.lastUsedAt), "dd/MM/yyyy HH:mm") : "Nunca"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                    onClick={() => { setSelectedKeyId(key.id); const tabEl = document.querySelector('[data-state][value="docs"]') as HTMLElement; tabEl?.click(); }}>
                                    <FileText className="w-4 h-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Gerar Documentação</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            {key.isActive && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-orange-600 hover:text-orange-700 hover:bg-orange-50" onClick={() => revokeMutation.mutate(key.id)}>
                                      <Ban className="w-4 h-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Revogar</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                    onClick={() => { if (confirm("Excluir permanentemente?")) deleteMutation.mutate(key.id); }}>
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Excluir</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DOCS TAB */}
        <TabsContent value="docs" className="space-y-4">
          <Card className="border shadow-sm">
            <CardContent className="py-4 px-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Key className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <Label className="text-sm font-medium whitespace-nowrap">Selecione a Chave de API:</Label>
                </div>
                <Select value={selectedKeyId || ""} onValueChange={setSelectedKeyId}>
                  <SelectTrigger className="sm:max-w-md">
                    <SelectValue placeholder="Escolha uma chave para gerar a documentação" />
                  </SelectTrigger>
                  <SelectContent>
                    {apiKeys.filter(k => k.isActive).map((key) => (
                      <SelectItem key={key.id} value={key.id}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{key.name}</span>
                          <span className="text-muted-foreground text-xs">({key.organizationName})</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedKey && (
                  <div className="flex gap-2 flex-shrink-0">
                    <Button size="sm" variant="outline" className="gap-1.5 h-9" onClick={downloadAsPDF}>
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1.5 h-9" onClick={downloadAsHTML}>
                      <Code className="h-3.5 w-3.5" />
                      HTML
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {!selectedKey ? (
            <div className="flex flex-col items-center justify-center py-20 px-4">
              <div className="h-20 w-20 rounded-2xl bg-muted/30 flex items-center justify-center mb-5">
                <BookOpen className="h-10 w-10 text-muted-foreground/40" />
              </div>
              <p className="text-lg font-medium text-muted-foreground">Selecione uma chave de API</p>
              <p className="text-sm text-muted-foreground/70 mt-1 text-center max-w-md">
                A documentação será gerada automaticamente com base nas permissões da chave selecionada, mostrando apenas os endpoints que ela pode acessar.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <Card className="border-0 shadow-sm bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-900/50 dark:to-blue-950/30">
                <CardContent className="py-4 px-5">
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    <div className="h-10 w-10 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0">
                      <Shield className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <h3 className="font-semibold text-sm">Documentação para:</h3>
                        <Badge variant="outline" className="font-mono">{selectedKey.name}</Badge>
                        <Badge variant="secondary" className="text-xs">{selectedKey.organizationName}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Autentique todas as requisições com o header <code className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded text-xs font-mono border">X-API-Key</code>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {(selectedKey.permissions || []).map(p => (
                          <Badge key={p} className="bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-400 text-[10px]">{p}</Badge>
                        ))}
                      </div>
                      <div className="mt-3 bg-slate-900 rounded-lg p-3 overflow-x-auto">
                        <code className="text-emerald-400 text-xs font-mono">curl -H "X-API-Key: SUA_CHAVE" {baseUrl}/api/external/jobs</code>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex items-center gap-2 px-1">
                <Server className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Endpoints Disponíveis</h3>
                <Badge variant="secondary" className="text-xs">{docEndpoints.length} endpoints</Badge>
              </div>

              {docEndpoints.map((ep) => (
                <Card key={ep.id} className="border shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md">
                  <button className="w-full text-left px-5 py-3.5 flex items-center gap-3 hover:bg-muted/30 transition-colors" onClick={() => toggleEndpoint(ep.id)}>
                    <Badge className={`${METHOD_COLORS[ep.method] || ""} border font-mono text-xs px-2.5 py-0.5 font-bold`}>{ep.method}</Badge>
                    <code className="font-mono text-sm text-foreground/80 flex-1 truncate">{ep.path}</code>
                    <span className="text-xs text-muted-foreground hidden sm:block">{ep.title}</span>
                    <ArrowDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 flex-shrink-0 ${expandedEndpoint === ep.id ? "rotate-180" : ""}`} />
                  </button>

                  {expandedEndpoint === ep.id && (
                    <div className="border-t px-5 py-4 bg-muted/10 space-y-4">
                      <div className="flex items-start justify-between">
                        <p className="text-sm text-muted-foreground">{ep.description}</p>
                        {ep.permission && <Badge variant="outline" className="text-[10px] flex-shrink-0 ml-2">{ep.permission}</Badge>}
                      </div>

                      {ep.params && (
                        <div>
                          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-2">
                            <Search className="h-3 w-3" />Parâmetros de Query
                          </Label>
                          <div className="bg-slate-50 dark:bg-slate-900/50 border rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="border-b bg-muted/30"><th className="text-left p-2 font-semibold">Parâmetro</th><th className="text-left p-2 font-semibold">Tipo</th><th className="text-left p-2 font-semibold">Obrigatório</th><th className="text-left p-2 font-semibold">Descrição</th></tr></thead>
                              <tbody>
                                {ep.params.map((p: any) => (
                                  <tr key={p.name} className="border-b last:border-0">
                                    <td className="p-2 font-mono text-indigo-600 dark:text-indigo-400">{p.name}</td>
                                    <td className="p-2 text-muted-foreground">{p.type}</td>
                                    <td className="p-2">{p.required ? <Badge variant="destructive" className="text-[9px] px-1 py-0">sim</Badge> : <span className="text-muted-foreground">não</span>}</td>
                                    <td className="p-2 text-muted-foreground">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {ep.body && (
                        <div>
                          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-2">
                            <Code className="h-3 w-3" />Corpo da Requisição
                          </Label>
                          <div className="bg-slate-50 dark:bg-slate-900/50 border rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="border-b bg-muted/30"><th className="text-left p-2 font-semibold">Campo</th><th className="text-left p-2 font-semibold">Tipo</th><th className="text-left p-2 font-semibold">Obrigatório</th><th className="text-left p-2 font-semibold">Descrição</th></tr></thead>
                              <tbody>
                                {ep.body.map((b: any) => (
                                  <tr key={b.name} className="border-b last:border-0">
                                    <td className="p-2 font-mono text-indigo-600 dark:text-indigo-400">{b.name}</td>
                                    <td className="p-2 text-muted-foreground">{b.type}</td>
                                    <td className="p-2">{b.required ? <Badge variant="destructive" className="text-[9px] px-1 py-0">sim</Badge> : <span className="text-muted-foreground">não</span>}</td>
                                    <td className="p-2 text-muted-foreground">{b.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div>
                        <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-2">
                          <FileText className="h-3 w-3" />Resposta (200 OK)
                        </Label>
                        <div className="bg-slate-50 dark:bg-slate-900/50 border rounded-lg p-3 overflow-x-auto">
                          <pre className="font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-pre">{ep.response}</pre>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <Terminal className="h-3 w-3" />Exemplo cURL
                          </Label>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs gap-1" onClick={() => copyToClipboard(ep.curl.replace(/\\\n\s*/g, " "))}>
                            <Copy className="h-3 w-3" />Copiar
                          </Button>
                        </div>
                        <div className="bg-slate-900 rounded-lg p-3 overflow-x-auto">
                          <pre className="font-mono text-xs text-emerald-400 whitespace-pre">{ep.curl}</pre>
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              ))}

              <Card className="border shadow-sm overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Códigos de Erro</CardTitle>
                      <CardDescription className="text-xs">Possíveis erros retornados pela API</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { code: "400", label: "Erro de validação nos dados enviados", color: "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-800" },
                      { code: "401", label: "API key inválida ou ausente", color: "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-800" },
                      { code: "403", label: "Chave desativada ou sem permissão", color: "bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-950/30 dark:border-orange-800" },
                      { code: "404", label: "Recurso não encontrado ou fora da organização", color: "bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-950/30 dark:border-slate-800" },
                      { code: "500", label: "Erro interno do servidor", color: "bg-gray-50 border-gray-200 text-gray-700 dark:bg-gray-950/30 dark:border-gray-800" },
                    ].map((err) => (
                      <div key={err.code} className={`flex items-center gap-3 p-3 rounded-lg border ${err.color}`}>
                        <Badge variant="outline" className="font-mono font-bold text-xs">{err.code}</Badge>
                        <span className="text-xs">{err.label}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* FLOW TAB */}
        <TabsContent value="flow" className="space-y-4">
          <Card className="border shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center shadow-md shadow-blue-600/20">
                  <Zap className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">Fluxo de Integração (Exemplo SG3)</CardTitle>
                  <CardDescription>Passo a passo da integração entre sistema externo e GoVagas</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <div className="absolute left-[23px] top-8 bottom-8 w-0.5 bg-gradient-to-b from-blue-300 via-purple-300 via-green-300 to-orange-300 dark:from-blue-700 dark:via-purple-700 dark:via-green-700 dark:to-orange-700" />
                <div className="space-y-6 relative">
                  {[
                    { step: 1, title: "Sistema externo consulta dados auxiliares", subtitle: "GET /companies + /clients + /professions + /cost-centers + /job-statuses", description: "Primeiro passo: obter os IDs de empresa, cliente, profissões, centros de custo e os statuses de vaga válidos para usar nos próximos passos", color: "bg-slate-600", bgColor: "bg-slate-50 border-slate-200 dark:bg-slate-950/40 dark:border-slate-800" },
                    { step: 2, title: "Sistema externo cria a vaga", subtitle: "POST /api/external/jobs", description: "Envia os dados da vaga com os IDs obtidos. A vaga é criada com status 'aberto'. Profissões e centros de custo são resolvidos automaticamente por nome.", color: "bg-blue-600", bgColor: "bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:border-blue-800" },
                    { step: 3, title: "GoVagas processa o recrutamento", subtitle: "Triagem → Entrevistas → Seleção", description: "Equipe de RH realiza todo o processo seletivo na plataforma: triagem, testes, entrevistas e seleção final", color: "bg-purple-600", bgColor: "bg-purple-50 border-purple-200 dark:bg-purple-950/40 dark:border-purple-800" },
                    { step: 4, title: "Candidato é selecionado", subtitle: "Status atualizado no Kanban do GoVagas", description: "Candidato aprovado e movido para a etapa final. Dados ficam disponíveis via API", color: "bg-green-600", bgColor: "bg-green-50 border-green-200 dark:bg-green-950/40 dark:border-green-800" },
                    { step: 5, title: "Sistema externo consulta o resultado", subtitle: "GET /api/external/jobs/:id/applications", description: "Busca as candidaturas da vaga e identifica o candidato selecionado com seus dados completos", color: "bg-orange-600", bgColor: "bg-orange-50 border-orange-200 dark:bg-orange-950/40 dark:border-orange-800" },
                    { step: 6, title: "Sistema externo atualiza o status final", subtitle: "PATCH /api/external/jobs/:id/status", description: "Confirma a admissão atualizando o status da vaga para 'concluida'. Use GET /api/external/job-statuses para consultar todos os statuses válidos.", color: "bg-teal-600", bgColor: "bg-teal-50 border-teal-200 dark:bg-teal-950/40 dark:border-teal-800" },
                  ].map((item) => (
                    <div key={item.step} className={`flex items-start gap-4 p-4 rounded-xl border ${item.bgColor}`}>
                      <div className={`w-[46px] h-[46px] rounded-xl ${item.color} text-white flex items-center justify-center text-lg font-bold flex-shrink-0 shadow-md`}>{item.step}</div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{item.title}</p>
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">{item.subtitle}</p>
                        <p className="text-xs text-muted-foreground mt-1.5">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border shadow-sm bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30 border-amber-200 dark:border-amber-800">
            <CardContent className="py-4 px-5">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Segurança & Boas Práticas</p>
                  <ul className="text-xs text-amber-700/80 dark:text-amber-400/80 mt-2 space-y-1 list-disc list-inside">
                    <li>Chaves são criptografadas com SHA-256 e nunca armazenadas em texto plano</li>
                    <li>Cada chave é vinculada a uma organização com isolamento total dos dados</li>
                    <li>Use permissões granulares: conceda apenas o acesso necessário para cada integração</li>
                    <li>Revogue chaves comprometidas imediatamente na aba "Chaves de API"</li>
                    <li>Utilize HTTPS em todas as requisições em ambiente de produção</li>
                    <li>Nunca compartilhe chaves em repositórios de código ou logs</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* CREATE DIALOG */}
      <Dialog open={isCreateOpen} onOpenChange={(open) => {
        if (!open && createdKey) {
          if (confirm("Você já copiou a chave? Ela não será exibida novamente!")) closeCreateDialog();
        } else if (!open) closeCreateDialog();
      }}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {createdKey ? <><CheckCircle className="h-5 w-5 text-emerald-600" />Chave Criada</> : <><Key className="h-5 w-5 text-blue-600" />Nova Chave de API</>}
            </DialogTitle>
            <DialogDescription>
              {createdKey ? "Copie a chave abaixo. Ela não será exibida novamente." : "Configure a nova chave de API com as permissões adequadas."}
            </DialogDescription>
          </DialogHeader>

          {createdKey ? (
            <div className="space-y-4">
              <div className="bg-emerald-50 border-2 border-emerald-400 p-5 rounded-xl">
                <Label className="text-xs font-bold mb-2 block text-emerald-800 uppercase tracking-wider">Sua Chave de API</Label>
                <div className="flex gap-2">
                  <Input value={createdKey} readOnly className="font-mono text-xs bg-white border-emerald-300" onClick={(e) => e.currentTarget.select()} />
                  <Button size="icon" onClick={() => copyToClipboard(createdKey)} className="bg-emerald-600 hover:bg-emerald-700 flex-shrink-0">
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                <p className="text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>Esta chave só será exibida uma vez. Copie e guarde em local seguro.</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Organização</Label>
                <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
                  <SelectTrigger><SelectValue placeholder="Selecione a organização" /></SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Nome da Chave</Label>
                <Input placeholder="Ex: Integração SG3, API Produção..." value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} />
                <p className="text-xs text-muted-foreground">Nome descritivo para identificar esta integração</p>
              </div>

              {selectedOrgId && (
                <div className="space-y-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Shield className="w-4 h-4 text-amber-600" />
                    <Label className="text-sm font-semibold text-amber-800 dark:text-amber-300">Restrição por Cliente / Empresa (opcional)</Label>
                  </div>
                  <p className="text-xs text-amber-700 dark:text-amber-400 -mt-2">Deixe vazio para acesso geral. Selecione para restringir a chave a um cliente ou empresa específicos.</p>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Cliente</Label>
                    <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                      <SelectTrigger><SelectValue placeholder="Todos os clientes (sem restrição)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Todos os clientes (sem restrição)</SelectItem>
                        {orgClients.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Empresa</Label>
                    <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                      <SelectTrigger><SelectValue placeholder="Todas as empresas (sem restrição)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Todas as empresas (sem restrição)</SelectItem>
                        {orgCompanies.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Permissões</Label>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedPermissions(ALL_PERMISSIONS.map(p => p.key))}>Todas</Button>
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedPermissions([])}>Nenhuma</Button>
                  </div>
                </div>

                <div className="space-y-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg p-3 border">
                  {PERMISSION_GROUPS.map(group => (
                    <div key={group}>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">{group}</p>
                      <div className="space-y-1.5">
                        {ALL_PERMISSIONS.filter(p => p.group === group).map(perm => (
                          <label key={perm.key} className="flex items-start gap-2.5 cursor-pointer hover:bg-white dark:hover:bg-slate-800 p-1.5 rounded transition-colors">
                            <Checkbox
                              checked={selectedPermissions.includes(perm.key)}
                              onCheckedChange={() => togglePermission(perm.key)}
                              className="mt-0.5"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium leading-tight">{perm.label}</p>
                              <p className="text-[11px] text-muted-foreground">{perm.description}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  {selectedPermissions.length} permissão(ões) selecionada(s)
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            {createdKey ? (
              <Button onClick={closeCreateDialog} variant="outline">Fechar</Button>
            ) : (
              <>
                <Button variant="outline" onClick={closeCreateDialog}>Cancelar</Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700">
                  {createMutation.isPending ? (
                    <><div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" />Criando...</>
                  ) : (
                    <><Plus className="w-4 h-4 mr-2" />Criar Chave</>
                  )}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
