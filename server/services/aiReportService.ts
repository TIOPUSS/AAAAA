import OpenAI from "openai";
import { storage } from "../storage";

interface LocationDetail {
  location: string;
  count: number;
  avgDays: number;
  productive: number;
  unproductive: number;
  companies: Record<string, number>;
  clients: Record<string, number>;
  departments: Record<string, number>;
  contractTypes: Record<string, number>;
  statuses: Record<string, number>;
  salaryRange: { min: number | null; max: number | null; avg: number | null };
  agingOver30: number;
  jobTitles: string[];
  openingReasons: Record<string, number>;
}

interface ReportData {
  organizationName: string;
  totalJobsInSystem: number;
  closedJobs: number;
  summary: {
    totalActive: number;
    productiveCount: number;
    unproductiveCount: number;
    lostRevenue: number;
    productiveJobValue: number;
    avgDays: number;
    outsideSLA: number;
    slaPercent: number;
    withinSLA: number;
    withinSLAPercent: number;
  };
  byStatus: Array<{ status: string; count: number; avgDays: number }>;
  byCompany: Array<{ name: string; total: number; productive: number; unproductive: number; avgDays: number }>;
  byCompanyStatus: Array<{ name: string; statuses: Record<string, number>; total: number; avgDays: number }>;
  byCompanyProductive: Array<{ name: string; productive: number; avgDays: number }>;
  byDepartment: Array<{ name: string; total: number; productive: number; unproductive: number }>;
  byRecruiter: Array<{ name: string; count: number }>;
  byLocation: Array<{ location: string; count: number }>;
  byLocationDetailed?: LocationDetail[];
  byCostCenter: Array<{ name: string; count: number }>;
  agingBuckets: Record<string, number>;
  financialBreakdown: Array<{ contractType: string; productiveCount: number; billingPerEmployee: number; lostRevenue: number }>;
  byOpeningReason: Array<{ reason: string; count: number }>;
  byContractType: Array<{ type: string; total: number; productive: number }>;
}

export interface ComprehensiveAIAnalysis {
  executiveSummary: string;
  panoramaAlerts: Array<{ title: string; text: string; type: string }>;
  financialAlerts: Array<{ title: string; text: string; type: string }>;
  companyDiagnostics: Array<{ company: string; diagnostic: string }>;
  locationAnalyses: Array<{
    location: string;
    priority: string;
    problemData: string[];
    whyCritical: string[];
    executionPlan: string[];
    meta: string;
  }>;
  geographicConclusion: string;
  geographicQuickWins: string;
  departmentInsight: string;
  bottlenecks: Array<{ title: string; text: string }>;
  strategies: Array<{
    title: string;
    priority: string;
    items: string[];
    impact: string;
  }>;
  actionPlan: Array<{
    period: string;
    title: string;
    dateRange: string;
    text: string;
  }>;
  planGoal: string;
  planGoalDesc: string;
  roiRecovery: string;
  roiRecoveryDesc: string;
  roiInitiatives: Array<{
    name: string;
    investment: string;
    returnExpected: string;
    roi: string;
  }>;
  roiTotalInvestment: string;
  roiTotalHires: string;
  roiTotalROI: string;
  roiMetrics: Array<{
    value: string;
    label: string;
    desc: string;
  }>;
  roiOptimisticScenario: string;
  conclusionSummary: string;
  top5Actions: Array<{
    action: string;
    responsible: string;
    deadline: string;
    impact: string;
  }>;
  governanceMeetings: string[];
  governanceKPIs: string[];
  finalGoal: string;
  finalGoalDesc: string;
}

function buildDataContext(reportData: ReportData): string {
  const statusLabels: Record<string, string> = {
    em_recrutamento: "Em Recrutamento", aprovada: "Aprovada", nova_vaga: "Nova Vaga",
    em_dp: "Em DP", em_admissao: "Em Admissao", documento: "Documentacao",
    aberto: "Aberto", standby: "Stand By", em_aprovacao: "Em Aprovacao",
  };
  const contractLabels: Record<string, string> = {
    clt: "CLT", intermitente: "Intermitente", temporario: "Temporario", pj: "PJ",
  };
  const reasonLabels: Record<string, string> = {
    substituicao: "Substituicao", aumento_quadro: "Aumento de Quadro",
  };

  const financialBreakdown = reportData.financialBreakdown || [];
  const byStatus = reportData.byStatus || [];
  const byCompany = reportData.byCompany || [];
  const byCompanyStatus = reportData.byCompanyStatus || [];
  const byCompanyProductive = reportData.byCompanyProductive || [];
  const agingBuckets = reportData.agingBuckets || {};
  const byDepartment = reportData.byDepartment || [];
  const byRecruiter = reportData.byRecruiter || [];
  const byLocation = reportData.byLocation || [];
  const byLocationDetailed = reportData.byLocationDetailed || [];
  const byCostCenter = reportData.byCostCenter || [];
  const byOpeningReason = reportData.byOpeningReason || [];
  const byContractType = reportData.byContractType || [];
  const summary = reportData.summary || {} as any;

  const totalLostRevenue = financialBreakdown.reduce((s: number, f: any) => s + (f.lostRevenue || 0), 0);
  const cancelledOther = (reportData.totalJobsInSystem || 0) - (reportData.closedJobs || 0) - (summary.totalActive || 0);
  const openRate = (reportData.totalJobsInSystem || 0) > 0 ? Math.round(((summary.totalActive || 0) / reportData.totalJobsInSystem) * 100) : 0;
  const closedRate = (reportData.totalJobsInSystem || 0) > 0 ? Math.round(((reportData.closedJobs || 0) / reportData.totalJobsInSystem) * 100) : 0;
  const cancelRate = (reportData.totalJobsInSystem || 0) > 0 ? Math.round((cancelledOther / reportData.totalJobsInSystem) * 100) : 0;

  const totalRecruiterLoad = byRecruiter.reduce((s, r) => s + r.count, 0);
  const avgRecruiterLoad = byRecruiter.length > 0 ? Math.round(totalRecruiterLoad / byRecruiter.length) : 0;
  const maxRecruiter = byRecruiter.length > 0 ? byRecruiter.reduce((a, b) => a.count > b.count ? a : b) : null;

  const totalAgingOver30 = Object.entries(agingBuckets).reduce((s, [k, v]) => {
    const days = parseInt(k.split('-')[0] || k.replace('+', ''));
    return days >= 31 ? s + (v as number) : s;
  }, 0);

  const substitutionJobs = byOpeningReason.find(r => r.reason === 'substituicao');
  const substitutionRate = (summary.totalActive || 0) > 0 && substitutionJobs ? Math.round((substitutionJobs.count / (summary.totalActive || 0)) * 100) : 0;
  const productiveRate = (summary.totalActive || 0) > 0 ? Math.round(((summary.productiveCount || 0) / (summary.totalActive || 0)) * 100) : 0;
  const annualLostRevenue = totalLostRevenue * 12;

  let locationDetailedSection = '';
  if (byLocationDetailed.length > 0) {
    locationDetailedSection = `
=== ANALISE DETALHADA POR LOCALIDADE (dados granulares) ===
${byLocationDetailed.map((loc, idx) => {
  const salaryInfo = loc.salaryRange.avg 
    ? `Faixa salarial: R$ ${loc.salaryRange.min?.toLocaleString('pt-BR') || '?'} - R$ ${loc.salaryRange.max?.toLocaleString('pt-BR') || '?'} (media R$ ${loc.salaryRange.avg.toLocaleString('pt-BR')})`
    : 'Faixa salarial: nao informada';
  const companiesList = Object.entries(loc.companies).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}(${c})`).join(', ');
  const clientsList = Object.entries(loc.clients || {}).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}(${c})`).join(', ');
  const deptsList = Object.entries(loc.departments).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}(${c})`).join(', ');
  const statusList = Object.entries(loc.statuses).sort((a, b) => b[1] - a[1]).map(([s, c]) => `${statusLabels[s] || s}(${c})`).join(', ');
  const contractList = Object.entries(loc.contractTypes).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${contractLabels[t] || t}(${c})`).join(', ');
  const reasonList = Object.entries(loc.openingReasons).sort((a, b) => b[1] - a[1]).map(([r, c]) => `${reasonLabels[r] || r}(${c})`).join(', ');
  const substitutionCount = loc.openingReasons['substituicao'] || 0;
  const substRate = loc.count > 0 ? Math.round((substitutionCount / loc.count) * 100) : 0;
  const agingRate = loc.count > 0 ? Math.round((loc.agingOver30 / loc.count) * 100) : 0;
  return `
--- LOCALIDADE #${idx + 1}: ${loc.location} ---
  Vagas: ${loc.count} (${((loc.count / (summary.totalActive || 1)) * 100).toFixed(1)}% do total)
  Media dias em aberto: ${loc.avgDays} dias
  Produtivas: ${loc.productive} | Improdutivas: ${loc.unproductive}
  Vagas >30 dias: ${loc.agingOver30} (${agingRate}% das vagas desta localidade)
  ${salaryInfo}
  Empresas: ${companiesList}
  Clientes: ${clientsList || 'nao informado'}
  Departamentos: ${deptsList}
  Status: ${statusList}
  Contratos: ${contractList}
  Motivos abertura: ${reasonList}
  Taxa de substituicao local: ${substRate}%
  Cargos/funcoes: ${loc.jobTitles.join(', ') || 'nao detalhado'}`;
}).join('\n')}
`;
  }

  return `
DADOS DO RELATORIO DE RECRUTAMENTO - ${reportData.organizationName || 'N/A'}
Data: ${new Date().toLocaleDateString('pt-BR')}

=== RESUMO GERAL ===
- Total vagas ativas em aberto: ${summary.totalActive || 0}
- Vagas produtivas (geram faturamento): ${summary.productiveCount || 0} (${productiveRate}% do total)
- Vagas improdutivas: ${summary.unproductiveCount || 0}
- Faturamento mensal perdido (vagas produtivas nao preenchidas): R$ ${totalLostRevenue.toLocaleString('pt-BR')}/mes
- Projecao de perda anual: R$ ${annualLostRevenue.toLocaleString('pt-BR')}/ano
- Valor medio por vaga produtiva: R$ ${(summary.productiveJobValue || 0).toLocaleString('pt-BR')}/mes
- Dias medios em aberto: ${summary.avgDays || 0} dias
- Fora do SLA (>30 dias): ${summary.outsideSLA || 0} vagas (${summary.slaPercent || 0}%)
- Dentro do SLA (<30 dias): ${summary.withinSLA || 0} vagas (${summary.withinSLAPercent || 0}%)

=== HISTORICO / PIPELINE COMPLETO ===
- Total vagas ja abertas no sistema: ${reportData.totalJobsInSystem || 0}
- Fechadas com sucesso: ${reportData.closedJobs || 0} (${closedRate}% do total)
- Canceladas/reprovadas/outras: ${cancelledOther} (${cancelRate}% do total)
- Em aberto atualmente: ${summary.totalActive || 0} (${openRate}% do total)
- Taxa de conversao (fechadas / total): ${closedRate}%

=== VAGAS POR STATUS (detalhado) ===
${byStatus.map((s: any) => `- ${statusLabels[s.status] || s.status}: ${s.count} vagas (${((s.count / (summary.totalActive || 1)) * 100).toFixed(1)}%), media ${s.avgDays} dias em aberto`).join('\n') || 'Sem dados'}

=== VAGAS POR EMPRESA (detalhado) ===
${byCompany.map((c: any) => `- ${c.name}: ${c.total} vagas total (${((c.total / (summary.totalActive || 1)) * 100).toFixed(1)}% do backlog), ${c.productive} produtivas, ${c.unproductive} improdutivas, media ${c.avgDays} dias`).join('\n') || 'Sem dados'}

=== EMPRESA x STATUS (cruzamento detalhado) ===
${byCompanyStatus.map((c: any) => `- ${c.name} (${c.total} vagas, media ${c.avgDays}d): ${Object.entries(c.statuses || {}).map(([s, n]) => `${statusLabels[s] || s}=${n}`).join(', ')}`).join('\n') || 'Sem dados'}

=== VAGAS PRODUTIVAS POR EMPRESA (com faturamento) ===
${byCompanyProductive.map((c: any) => {
  const companyRevenueLost = c.productive * (summary.productiveJobValue || 0);
  return `- ${c.name}: ${c.productive} vagas produtivas, media ${c.avgDays} dias, ~R$ ${companyRevenueLost.toLocaleString('pt-BR')}/mes perdido`;
}).join('\n') || 'Sem dados'}

=== AGING / ENVELHECIMENTO DAS VAGAS ===
${Object.entries(agingBuckets).map(([k, v]) => `- ${k} dias: ${v} vagas (${(((v as number) / (summary.totalActive || 1)) * 100).toFixed(1)}%)`).join('\n') || 'Sem dados'}
- Total vagas >30 dias: ${totalAgingOver30} (${((totalAgingOver30 / (summary.totalActive || 1)) * 100).toFixed(1)}%)

=== IMPACTO FINANCEIRO POR TIPO DE CONTRATO ===
${financialBreakdown.map((f: any) => `- ${contractLabels[f.contractType] || f.contractType}: ${f.productiveCount} produtivas x R$ ${(f.billingPerEmployee || 0).toLocaleString('pt-BR')}/colaborador = R$ ${(f.lostRevenue || 0).toLocaleString('pt-BR')}/mes perdido`).join('\n') || 'Sem dados'}
- TOTAL PERDIDO MENSAL: R$ ${totalLostRevenue.toLocaleString('pt-BR')}/mes
- TOTAL PERDIDO ANUAL (projecao): R$ ${annualLostRevenue.toLocaleString('pt-BR')}/ano

=== VAGAS POR DEPARTAMENTO ===
${byDepartment.map((d: any) => `- ${d.name}: ${d.total} total (${d.productive} produtivas, ${d.unproductive} improdutivas) - ${((d.total / (summary.totalActive || 1)) * 100).toFixed(1)}% do total`).join('\n') || 'Sem dados'}

=== CARGA POR RECRUTADOR ===
${byRecruiter.map((r: any) => `- ${r.name}: ${r.count} vagas ativas`).join('\n') || 'Sem dados'}
- Media de vagas por recrutador: ${avgRecruiterLoad}
- Recrutador com maior carga: ${maxRecruiter ? `${maxRecruiter.name} (${maxRecruiter.count} vagas)` : 'N/A'}
- Total de recrutadores ativos: ${byRecruiter.length}

=== VAGAS POR LOCALIDADE (RESUMO) ===
${byLocation.map((l: any) => `- ${l.location}: ${l.count} vagas (${((l.count / (summary.totalActive || 1)) * 100).toFixed(1)}%)`).join('\n') || 'Sem dados'}
- Total de localidades com vagas: ${byLocation.length}
${locationDetailedSection}
=== VAGAS POR CENTRO DE CUSTOS ===
${byCostCenter.map((c: any) => `- ${c.name}: ${c.count} vagas`).join('\n') || 'Sem dados'}

=== MOTIVO DE ABERTURA ===
${byOpeningReason.map((r: any) => `- ${reasonLabels[r.reason] || r.reason}: ${r.count} vagas (${(((r.count) / (summary.totalActive || 1)) * 100).toFixed(1)}%)`).join('\n') || 'Sem dados'}
- Taxa de substituicao: ${substitutionRate}%

=== TIPO DE CONTRATO ===
${byContractType.map((c: any) => `- ${contractLabels[c.type] || c.type}: ${c.total} total, ${c.productive} produtivas`).join('\n') || 'Sem dados'}

=== INDICADORES CALCULADOS ===
- Taxa de vagas em aberto: ${openRate}% (benchmark saudavel: <15-20%)
- SLA compliance: ${summary.withinSLAPercent || 0}% (benchmark: >85%)
- Tempo medio: ${summary.avgDays || 0} dias (benchmark operacional: 15-21 dias, administrativo: 25-30 dias)
- Vagas >30 dias: ${totalAgingOver30} (${((totalAgingOver30 / (summary.totalActive || 1)) * 100).toFixed(1)}%) (meta: <10%)
- Taxa de substituicao: ${substitutionRate}% (benchmark: <25% indica retencao saudavel)
- Carga media/recrutador: ${avgRecruiterLoad} vagas (benchmark produtivo: 15-25 vagas/recrutador)
- Vagas produtivas: ${productiveRate}% do total
`;
}

const PROVIDER_CONFIGS: Record<string, { baseURL?: string; defaultModel: string; headers?: Record<string, string> }> = {
  openai: { defaultModel: 'gpt-4o' },
  google: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash' },
  anthropic: { baseURL: 'https://api.anthropic.com/v1/', defaultModel: 'claude-sonnet-4-20250514', headers: { 'anthropic-version': '2023-06-01' } },
  groq: { baseURL: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
};

async function getAIClient(): Promise<{ client: OpenAI; model: string; provider: string } | null> {
  const activeProviderSetting = await storage.getSystemSetting('ai_active_provider');
  const provider = activeProviderSetting?.value || 'openai';

  const keyName = provider === 'openai' ? 'openai_api_key' : `${provider}_api_key`;
  const modelName = provider === 'openai' ? 'openai_model' : `${provider}_model`;

  const apiKeySetting = await storage.getSystemSetting(keyName);
  const modelSetting = await storage.getSystemSetting(modelName);

  if (!apiKeySetting?.value) {
    console.log(`[AI Report] ${provider} API key not configured`);
    return null;
  }

  let apiKey = apiKeySetting.value;
  try {
    const { decrypt, isEncrypted } = await import("../services/secretVault");
    if (isEncrypted(apiKey)) {
      apiKey = decrypt(apiKey);
    }
  } catch (e) {
    console.error('[AI Report] Decryption error, using raw key:', e);
  }

  const config = PROVIDER_CONFIGS[provider] || PROVIDER_CONFIGS.openai;
  const clientConfig: any = { apiKey };
  if (config.baseURL) clientConfig.baseURL = config.baseURL;
  if (config.headers) clientConfig.defaultHeaders = config.headers;

  const client = new OpenAI(clientConfig);
  const model = modelSetting?.value || config.defaultModel;

  return { client, model, provider };
}

async function retryOnRateLimit<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      if (err?.status === 429 && attempt < maxRetries) {
        const retryAfter = parseInt(err?.headers?.get?.('retry-after') || '15', 10);
        const waitMs = (retryAfter + 2) * 1000;
        console.log(`[AI Report] Rate limited. Waiting ${retryAfter + 2}s before retry ${attempt + 1}/${maxRetries}...`);
        await new Promise(r => setTimeout(r, waitMs));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Max retries exceeded');
}

export async function generateAIAnalysis(reportData: ReportData, customPrompt?: string | null): Promise<ComprehensiveAIAnalysis | null> {
  try {
    const aiClient = await getAIClient();
    if (!aiClient) return null;

    const { client: openai, model, provider } = aiClient;
    console.log(`[AI Report] Using provider: ${provider}, model: ${model}`);
    const dataContext = buildDataContext(reportData);
    const totalLostRevenue = (reportData.financialBreakdown || []).reduce((s: number, f: any) => s + (f.lostRevenue || 0), 0);

    const companiesCount = (reportData.byCompany || []).length;
    const locationsCount = (reportData.byLocation || []).length;
    const isLargeDataset = companiesCount > 8 || locationsCount > 15;
    const isMediumDataset = companiesCount > 4 || locationsCount > 8;
    
    const maxOutputCall1 = 16000;
    const maxOutputCall2 = isLargeDataset ? 14000 : isMediumDataset ? 12000 : 10000;
    const maxLocations = Math.min(isLargeDataset ? 10 : 8, locationsCount);

    const systemPrompt = `Voce e um consultor senior de RH e recrutamento operacional no Brasil com 20+ anos de experiencia em empresas de servicos terceirizados (facilities, logistica, manutencao, seguranca, limpeza, consultoria). Voce conhece profundamente o mercado de trabalho BRASILEIRO por regiao e cidade.

VOCE CONHECE O BRASIL PROFUNDAMENTE:
- Salario minimo atual: R$ 1.518 (2025). Operacional paga 1.0x a 1.5x o minimo dependendo da regiao.
- Capitais (SP, RJ, BH, Curitiba, POA): mercado competitivo, muitas opcoes para candidatos, custo de vida alto, precisa diferenciar salario/beneficios
- Cidades medias (Campinas, Joinville, Ribeirao Preto, Londrina, Uberlandia): mercado moderado, pool menor mas menos concorrencia
- Cidades pequenas/interior: pool de candidatos limitado, pouca concorrencia, mas dificuldade de atracao por falta de infraestrutura
- Regioes industriais (ABC paulista, Caxias do Sul, Joinville): alta demanda operacional, pleno emprego em muitos setores
- Nordeste: custo de vida menor, salarios menores, pool grande mas qualificacao pode ser desafio em funcoes tecnicas
- Sul: mercado aquecido, baixo desemprego, dificuldade de preencher vagas operacionais

BENCHMARKS DE MERCADO (Brasil 2024-2026):
- Tempo medio de preenchimento: operacional 15-21 dias, tecnico 30-45 dias, gestao 45-60 dias
- Taxa de turnover media: 35-40% (DIEESE), servicos terceirizados: 50-70%
- Custo de vaga em aberto: 1-3x o salario mensal por mes de delay (Robert Half 2024)
- SLA compliance benchmark: >85%
- Carga ideal por recrutador: 15-25 vagas simultaneas para operacional, 8-15 para tecnico
- Fontes mais efetivas para operacional: indicacao interna (35%), Indeed/Catho (25%), parcerias locais (20%)

REGRAS ABSOLUTAS:
1. Textos em portugues do Brasil SEM acentos (use "a" nao "a", "c" nao "c", "ao" nao "ao")
2. CITE NUMEROS REAIS dos dados - NAO invente
3. CADA localidade DEVE ter analise UNICA baseada nos dados especificos dela (faixa salarial, empresas, CLIENTES, tipos de contrato, aging, cargos)
4. NUNCA repita o mesmo texto/solucao para localidades diferentes - cada uma tem contexto unico
5. Use os dados detalhados de cada localidade: salario, empresas presentes, CLIENTES PELO NOME, departamentos, aging, motivos de abertura
6. Quando a localidade tem dados de salario, ANALISE se esta competitivo vs mercado local com VALORES EXATOS (ex: "R$ 1.550 vs piso de R$ 1.518 = margem de apenas 2%")
7. Quando tem dados de substituicao alta, ANALISE o problema de retencao NAQUELE local especifico com CAUSA PROVAVEL
8. Correlacione: localidade + empresas + CLIENTES + departamentos + salarios + aging = diagnostico UNICO
9. Responda APENAS com JSON valido, sem markdown, sem backticks
10. PROIBIDO duplicar paragrafos ou frases entre secoes - cada secao traz informacao NOVA
11. SEMPRE cite clientes/empresas pelo nome real dos dados (ex: "VALLOUREC", "LOCALIZA", "BOSCH") - NUNCA use "empresa X" ou "cliente Y"
12. Para cidades pequenas (<30k hab), NOMEIE cidades vizinhas maiores como fonte de candidatos com distancia aproximada`;

    const dataContextTokenEstimate = Math.round(dataContext.length / 3.5);
    const systemPromptTokenEstimate = Math.round(systemPrompt.length / 3.5);
    const totalEstimatedInput = dataContextTokenEstimate + systemPromptTokenEstimate + 4000;
    const totalEstimatedOutput = maxOutputCall1 + maxOutputCall2;
    const totalEstimatedTokens = (totalEstimatedInput * 2) + totalEstimatedOutput;

    console.log('[AI Report] === TOKEN BUDGET ===');
    console.log(`[AI Report] Model: ${model}`);
    console.log(`[AI Report] Dataset size: ${isLargeDataset ? 'LARGE' : isMediumDataset ? 'MEDIUM' : 'SMALL'} (${companiesCount} companies, ${locationsCount} locations)`);
    console.log(`[AI Report] Data context: ~${dataContextTokenEstimate} tokens`);
    console.log(`[AI Report] System prompt: ~${systemPromptTokenEstimate} tokens`);
    console.log(`[AI Report] Max output per call: Call1=${maxOutputCall1}, Call2=${maxOutputCall2}`);
    console.log(`[AI Report] Total estimated: ~${totalEstimatedTokens} tokens (input x2 + output)`);
    console.log(`[AI Report] Estimated cost (gpt-4o): ~$${((totalEstimatedInput * 2 * 2.5 / 1000000) + (totalEstimatedOutput * 10 / 1000000)).toFixed(3)}`);
    console.log(`[AI Report] Location analyses capped at: ${maxLocations}`);
    console.log(`[AI Report] Detailed location data available: ${(reportData.byLocationDetailed || []).length} locations`);

    const augmentedSystemPrompt = customPrompt 
      ? `${systemPrompt}\n\nINSTRUCAO PERSONALIZADA DO USUARIO:\n${customPrompt}\n\nSiga esta instrucao personalizada como prioridade, adaptando a analise de acordo.`
      : systemPrompt;

    const call1Result = await retryOnRateLimit(() =>
      generateDataAnalysis(openai, model, augmentedSystemPrompt, dataContext, reportData, maxOutputCall1, maxLocations)
    );

    const call2Result = await retryOnRateLimit(() =>
      generateStrategicPlanning(openai, model, augmentedSystemPrompt, dataContext, reportData, totalLostRevenue, maxOutputCall2)
    );

    if (!call1Result && !call2Result) {
      console.log('[AI Report] Both calls failed');
      return null;
    }

    const analysis: ComprehensiveAIAnalysis = {
      executiveSummary: call1Result?.executiveSummary || '',
      panoramaAlerts: call1Result?.panoramaAlerts || [],
      financialAlerts: call1Result?.financialAlerts || [],
      companyDiagnostics: call1Result?.companyDiagnostics || [],
      locationAnalyses: call1Result?.locationAnalyses || [],
      geographicConclusion: call1Result?.geographicConclusion || '',
      geographicQuickWins: call1Result?.geographicQuickWins || '',
      departmentInsight: call1Result?.departmentInsight || '',
      bottlenecks: call1Result?.bottlenecks || [],

      strategies: call2Result?.strategies || [],
      actionPlan: call2Result?.actionPlan || [],
      planGoal: call2Result?.planGoal || '',
      planGoalDesc: call2Result?.planGoalDesc || '',
      roiRecovery: call2Result?.roiRecovery || '',
      roiRecoveryDesc: call2Result?.roiRecoveryDesc || '',
      roiInitiatives: call2Result?.roiInitiatives || [],
      roiTotalInvestment: call2Result?.roiTotalInvestment || '',
      roiTotalHires: call2Result?.roiTotalHires || '',
      roiTotalROI: call2Result?.roiTotalROI || '',
      roiMetrics: call2Result?.roiMetrics || [],
      roiOptimisticScenario: call2Result?.roiOptimisticScenario || '',
      conclusionSummary: call2Result?.conclusionSummary || '',
      top5Actions: call2Result?.top5Actions || [],
      governanceMeetings: call2Result?.governanceMeetings || [],
      governanceKPIs: call2Result?.governanceKPIs || [],
      finalGoal: call2Result?.finalGoal || '',
      finalGoalDesc: call2Result?.finalGoalDesc || '',
    };

    console.log('[AI Report] === ANALYSIS COMPLETE ===');
    console.log('[AI Report] Content generated:', {
      companies: analysis.companyDiagnostics.length,
      locations: analysis.locationAnalyses.length,
      bottlenecks: analysis.bottlenecks.length,
      strategies: analysis.strategies.length,
      actionPlanPhases: analysis.actionPlan.length,
      top5Actions: analysis.top5Actions.length,
      hasExecutiveSummary: !!analysis.executiveSummary,
      hasConclusion: !!analysis.conclusionSummary,
    });

    return analysis;
  } catch (error) {
    console.error('[AI Report] Error generating AI analysis:', error);
    return null;
  }
}

async function generateDataAnalysis(
  openai: OpenAI,
  model: string,
  systemPrompt: string,
  dataContext: string,
  reportData: ReportData,
  maxOutputTokens: number = 16000,
  maxLocations: number = 8
): Promise<Partial<ComprehensiveAIAnalysis> | null> {
  try {
    const summary = reportData.summary || {} as any;
    const totalLostRevenue = (reportData.financialBreakdown || []).reduce((s: number, f: any) => s + (f.lostRevenue || 0), 0);
    const annualLoss = totalLostRevenue * 12;
    const totalAgingOver30 = Object.entries(reportData.agingBuckets || {}).reduce((s, [k, v]) => {
      const days = parseInt(k.split('-')[0] || k.replace('+', ''));
      return days >= 31 ? s + (v as number) : s;
    }, 0);

    const byLocationDetailed = reportData.byLocationDetailed || [];
    const topLocations = byLocationDetailed.slice(0, maxLocations);

    const locationInstructions = topLocations.map((loc, idx) => {
      const salaryInfo = loc.salaryRange.avg 
        ? `salario medio R$ ${loc.salaryRange.avg.toLocaleString('pt-BR')}, faixa R$ ${loc.salaryRange.min?.toLocaleString('pt-BR') || '?'}-${loc.salaryRange.max?.toLocaleString('pt-BR') || '?'}`
        : 'sem dados de salario';
      const companies = Object.entries(loc.companies).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}(${c})`).join(', ');
      const clientsList = Object.entries(loc.clients || {}).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}(${c})`).join(', ');
      const substRate = loc.count > 0 ? Math.round(((loc.openingReasons['substituicao'] || 0) / loc.count) * 100) : 0;
      const agingRate = loc.count > 0 ? Math.round((loc.agingOver30 / loc.count) * 100) : 0;
      return `LOCALIDADE #${idx + 1} "${loc.location}": ${loc.count} vagas, ${loc.avgDays}d media, ${loc.productive} produtivas, aging>30d=${loc.agingOver30}(${agingRate}%), subst=${substRate}%, ${salaryInfo}, empresas=[${companies}], clientes=[${clientsList || 'N/A'}], cargos=[${loc.jobTitles.slice(0, 5).join(', ')}]`;
    }).join('\n');

    const prompt = `MISSAO: Produza a PARTE 1 - Diagnostico Profundo com analise UNICA por localidade e empresa.

${dataContext}

INSTRUCOES DE ANALISE:

1. RESUMO EXECUTIVO (10-15 frases): Parecer para diretoria com diagnostico, benchmarks, 3 riscos principais, impacto financeiro 30/60/90 dias, taxa de conversao do pipeline.

2. PANORAMA (3 alertas): Cada alerta DEVE trazer informacao DIFERENTE - um sobre volume/taxa de abertura, outro sobre aging/pipeline, outro sobre concentracao/risco. Cada um com 6-10 frases profundas com calculos e benchmarks. NAO repita informacoes entre alertas.

3. FINANCEIRO (2 alertas): Um sobre perda acumulada com projecoes 30/60/90d, outro sobre turnover/substituicao. Calculos DETALHADOS e diferentes entre si.

4. DIAGNOSTICO POR EMPRESA: Para CADA uma das ${(reportData.byCompany || []).length} empresas, escreva 8-12 frases UNICAS identificando: problema raiz DAQUELA empresa, quais localidades/departamentos sao mais criticos PARA ELA, acao especifica diferente para cada empresa.

5. ANALISE GEOGRAFICA - REGRA CRITICA DE DIFERENCIACAO:
Cada localidade abaixo TEM dados DIFERENTES. Voce DEVE usar esses dados para criar analise UNICA.

${locationInstructions}

Para CADA localidade voce DEVE produzir uma analise RICA e DETALHADA com:

A) DADOS DO PROBLEMA (8-12 itens detalhados, NAO apenas numeros soltos):
- Total de vagas com breakdown por status (ex: "8 vagas: 4 em recrutamento, 2 em DP, 1 em admissao, 1 aprovada")
- Media de dias em aberto COM comparacao ao benchmark (ex: "22 dias media - dentro do SLA de 21d para operacional, mas 3 vagas acima de 45 dias puxam a media")
- Aging detalhado: quantas vagas em cada faixa (ex: "2 vagas 0-15d, 3 vagas 16-30d, 2 vagas 31-60d, 1 vaga 90+d")
- Taxa de substituicao com volume absoluto (ex: "75% substituicao (6 de 8 vagas) - indica turnover cronico nesta unidade")
- Salario medio COM analise competitiva detalhada (ex: "R$ 2.560 medio: 68% acima do piso de R$ 1.518, porem abaixo da media regional de R$ 2.800 para o mesmo cargo em capitais")
- Faixa salarial completa min-max (ex: "Faixa de R$ 1.550 a R$ 3.200 - amplitude de 106% sugere mix de cargos operacionais e tecnicos")
- Breakdown por tipo de contrato (ex: "5 CLT, 2 temporarios, 1 intermitente")
- Cargos especificos abertos com quantidade (ex: "3 Auxiliar de Producao, 2 Operador de Empilhadeira, 1 Soldador MIG, 1 Tecnico de Manutencao, 1 Porteiro")
- Clientes presentes PELO NOME com volume (ex: "FEMSA: 5 vagas, VALLOUREC: 3 vagas")
- Departamentos envolvidos (ex: "Producao: 5 vagas, Logistica: 2 vagas, Manutencao: 1 vaga")
- Motivos de abertura detalhados (ex: "6 substituicoes, 1 aumento de quadro, 1 nova posicao")
- Tipo produtiva/improdutiva (ex: "6 produtivas (R$ 30K de faturamento em risco), 2 improdutivas")

B) POR QUE REQUER ATENCAO (6-8 razoes com PROFUNDIDADE):
- CADA razao DEVE ter 2-3 frases explicando o IMPACTO REAL, nao apenas constatar o problema
- CITAR contexto regional: populacao da cidade, distancia de centros urbanos, industria predominante, nivel de desemprego local estimado
- Comparar salarios com o custo de vida LOCAL (ex: "R$ 2.560 em Marilia/SP pode parecer bom, mas o custo de aluguel medio de R$ 1.200 consome 47% do salario, tornando a vaga menos atrativa")
- Analisar pool de candidatos da regiao (ex: "Marilia tem 240k habitantes e polo universitario, pool razoavel para operacional mas concorre com Marilia Alimentos, Dori e outras industrias locais")
- Se alta substituicao: dar CAUSA RAIZ provavel (ex: "100% de substituicao em portaria sugere que a escala 12x36 combinada com salario de R$ 1.650 nao retém em cidade com opcoes em comercio local pagando similar sem turno noturno")
- Relacionar com o CLIENTE pelo nome (ex: "FEMSA como operacao de bebidas exige pontualidade e disponibilidade 24h, o que aumenta turnover de porteiros e operadores")
- Impacto no SLA do cliente (ex: "Com 50% das vagas acima de 30 dias, o risco de multa contratual com a FEMSA e de R$ X por vaga/mes de atraso")
- Risco de cascata (ex: "O nao preenchimento de operadores de empilhadeira impacta diretamente a logistica de distribuicao, podendo gerar multas de SLA de entrega do cliente FEMSA")

C) PLANO DE EXECUCAO DETALHADO (6-8 acoes HIPER-LOCALIZADAS):
- CADA acao com prazo, responsavel sugerido, custo estimado e resultado esperado
- Acoes adaptadas ao PORTE DA CIDADE:
  * Cidade <50k hab: SINE municipal, parceria com igrejas/associacoes, carro de som, panfletagem em comercio, parceria com prefeitura
  * Cidade 50-200k hab: SINE + Indeed/Catho, parcerias com SENAI/SENAC local, indicacao interna com bonus, panfletagem bairros operarios
  * Cidade 200-500k hab: Indeed/Catho + LinkedIn, feiras de emprego, parcerias com universidades/FATEC, hunting ativo
  * Capital/regiao metropolitana: LinkedIn + hunting, agencias de emprego, redes sociais pagas, programa de indicacao com bonus progressivo
- Nomear CIDADES VIZINHAS especificas com distancia para captacao (ex: "Recrutar em Tupa (70km, 70k hab) e Pompeia (30km, 22k hab) com ajuda de custo de transporte de R$ 200/mes")
- Estrategia de retencao especifica para o perfil de turnover local
- Parceiros locais NOMEADOS quando possivel (SENAI, SINE, CIEE, escolas tecnicas da regiao)
- Meta de custo por contratacao para esta localidade

D) META: Meta QUANTIFICADA com prazo e indicadores (ex: "Reduzir aging medio de 22 para 12 dias em 60 dias, preencher 6 das 8 vagas em 45 dias, reduzir taxa de substituicao de 100% para 40% em 90 dias atraves de ajuste salarial e programa de retencao")

PROIBICOES:
- NAO use frases genericas como "mercado competitivo" para todas as localidades
- NAO repita o mesmo plano de acao para localidades diferentes
- NAO copie textos entre localidades - cada uma tem DNA unico
- NAO use a mesma frase "necessario investigar causas" sem dar a causa provavel baseada nos dados
- NAO ignore os nomes dos clientes - eles DEVEM aparecer na analise
- NAO escreva itens curtos de 1-2 palavras (ex: "2 vagas") - CADA item deve ser uma frase completa com contexto
- NAO repita informacoes entre problemData e whyCritical - problemData sao os FATOS, whyCritical e a INTERPRETACAO

6. GARGALOS (5 gargalos): Cada um DIFERENTE e ESPECIFICO. Baseado em onde o pipeline trava, desbalanceamento de carga, localidades problematicas, status com acumulo anormal. Cada gargalo com 10-15 frases detalhando causa raiz, impacto financeiro calculado, e solucao com prazo.

Retorne JSON VALIDO:
{
  "executiveSummary": "15-20 frases de parecer executivo com dados reais, benchmarks e projecoes",
  "panoramaAlerts": [
    {"title": "titulo com dado numerico", "text": "8-12 frases analise profunda UNICA", "type": "danger|warning|info"}
  ],
  "financialAlerts": [
    {"title": "titulo com valor R$", "text": "10-15 frases com calculos detalhados e projecoes", "type": "danger|warning"}
  ],
  "companyDiagnostics": [
    {"company": "NOME EXATO", "diagnostic": "10-15 frases diagnostico UNICO para esta empresa com dados e acoes"}
  ],
  "locationAnalyses": [
    {
      "location": "NOME EXATO da localidade",
      "priority": "CRITICO|ALTA|MEDIA",
      "problemData": ["frase completa dado 1 com contexto", "frase dado 2 com numeros e comparacao", "...(8-12 itens detalhados)"],
      "whyCritical": ["interpretacao 1 com 2-3 frases de impacto", "interpretacao 2 com contexto regional", "...(6-8 razoes profundas)"],
      "executionPlan": ["acao 1 com prazo e custo estimado", "acao 2 hiper-localizada", "...(6-8 acoes detalhadas)"],
      "meta": "Meta com 3+ indicadores quantificados e prazos"
    }
  ],
  "geographicConclusion": "10-15 frases sobre padrao geografico com Pareto e recomendacao de hubs regionais",
  "geographicQuickWins": "8-10 frases com localidades especificas de resolucao rapida e impacto calculado",
  "departmentInsight": "10-15 frases cruzando departamento x localidade x contrato x cliente",
  "bottlenecks": [
    {"title": "Gargalo especifico com dados", "text": "10-15 frases com causa-raiz, impacto financeiro e solucao com prazo"}
  ]
}

REGRAS FINAIS:
- panoramaAlerts: exatamente 3, cada um sobre tema DIFERENTE
- financialAlerts: exatamente 2, com calculos DIFERENTES
- companyDiagnostics: para TODAS as ${(reportData.byCompany || []).length} empresas
- locationAnalyses: para as TOP ${maxLocations} localidades, cada uma com analise UNICA
- bottlenecks: exatamente 5, todos DIFERENTES entre si
- Responda APENAS com JSON valido`;

    console.log(`[AI Report] Call 1: Deep Data Analysis starting (max_tokens: ${maxOutputTokens})...`);
    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: 0.4,
      max_tokens: maxOutputTokens,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const usage = response.usage;
    console.log(`[AI Report] Call 1: Received ${content.length} chars | Tokens used: input=${usage?.prompt_tokens || '?'}, output=${usage?.completion_tokens || '?'}, total=${usage?.total_tokens || '?'}`);
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      executiveSummary: parsed.executiveSummary || '',
      panoramaAlerts: Array.isArray(parsed.panoramaAlerts) ? parsed.panoramaAlerts : [],
      financialAlerts: Array.isArray(parsed.financialAlerts) ? parsed.financialAlerts : [],
      companyDiagnostics: Array.isArray(parsed.companyDiagnostics) ? parsed.companyDiagnostics : [],
      locationAnalyses: Array.isArray(parsed.locationAnalyses) ? parsed.locationAnalyses : [],
      geographicConclusion: parsed.geographicConclusion || '',
      geographicQuickWins: parsed.geographicQuickWins || '',
      departmentInsight: parsed.departmentInsight || '',
      bottlenecks: Array.isArray(parsed.bottlenecks) ? parsed.bottlenecks : [],
    };
  } catch (error) {
    console.error('[AI Report] Call 1 (Data Analysis) failed:', error);
    return null;
  }
}

async function generateStrategicPlanning(
  openai: OpenAI,
  model: string,
  systemPrompt: string,
  dataContext: string,
  reportData: ReportData,
  totalLostRevenue: number,
  maxOutputTokens: number = 14000
): Promise<Partial<ComprehensiveAIAnalysis> | null> {
  try {
    const summary = reportData.summary || {} as any;
    const targetReduction = Math.round((summary.totalActive || 0) * 0.7);
    const recoveredRevenue = Math.round(totalLostRevenue * 0.7);
    const targetAvgDays = Math.max(10, Math.round((summary.avgDays || 20) * 0.5));
    const productiveJobValue = summary.productiveJobValue || 0;
    const annualRecovery = recoveredRevenue * 12;
    const avgRecruiterLoad = (reportData.byRecruiter || []).length > 0 
      ? Math.round((reportData.byRecruiter || []).reduce((s, r) => s + r.count, 0) / (reportData.byRecruiter || []).length) 
      : 0;

    const byLocationDetailed = reportData.byLocationDetailed || [];
    const topCriticalLocations = byLocationDetailed.slice(0, 5).map(l => {
      const topClients = Object.entries(l.clients || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => n).join('/');
      return `${l.location}[${topClients || 'N/A'}]`;
    }).join(', ');
    const locationsWithHighAging = byLocationDetailed.filter(l => l.agingOver30 > l.count * 0.5).map(l => `${l.location}(${l.agingOver30})`).join(', ');
    const locationsWithHighSubstitution = byLocationDetailed.filter(l => {
      const subst = l.openingReasons['substituicao'] || 0;
      return subst > l.count * 0.4;
    }).map(l => `${l.location}(${Math.round(((l.openingReasons['substituicao'] || 0) / l.count) * 100)}%)`).join(', ');
    const allClients = new Map<string, number>();
    byLocationDetailed.forEach(l => {
      Object.entries(l.clients || {}).forEach(([name, count]) => {
        allClients.set(name, (allClients.get(name) || 0) + count);
      });
    });
    const topClientsSummary = Array.from(allClients.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, c]) => `${n}(${c})`).join(', ');

    const prompt = `MISSAO: Produza a PARTE 2 - Plano Estrategico de 90 Dias com calculos de ROI baseados nos dados REAIS.

${dataContext}

CONTEXTO PARA CALCULOS:
- Meta de reducao: 70% do backlog (de ${summary.totalActive || 0} para ~${(summary.totalActive || 0) - targetReduction})
- Faturamento a recuperar: ~R$ ${recoveredRevenue.toLocaleString('pt-BR')}/mes (R$ ${annualRecovery.toLocaleString('pt-BR')}/ano)
- Meta tempo medio: de ${summary.avgDays || 0} para ~${targetAvgDays} dias
- Localidades mais criticas: ${topCriticalLocations || 'ver dados'}
- Localidades com aging critico (>50% vagas >30d): ${locationsWithHighAging || 'nenhuma identificada'}
- Localidades com alta substituicao (>40%): ${locationsWithHighSubstitution || 'nenhuma identificada'}
- Recrutadores: ${(reportData.byRecruiter || []).length} ativos, media ${avgRecruiterLoad} vagas cada
- Empresas: ${(reportData.byCompany || []).map((c: any) => `${c.name}(${c.total})`).join(', ')}
- Clientes com mais vagas: ${topClientsSummary || 'ver dados detalhados'}

INSTRUCOES - CADA SECAO DEVE TRAZER INFORMACAO NOVA (cite CLIENTES e LOCALIDADES pelos nomes reais):

1. ESTRATEGIAS (4-6): Cada uma DIFERENTE. Nao repita "fazer blitz" em duas estrategias. Exemplos de eixos diferentes:
   - Destravamento de pipeline (vagas em DP/Documento)
   - Recrutamento ativo por localidade (com acoes DIFERENTES por tipo de cidade)
   - Programa de indicacao (calcular bonus vs custo de recrutamento)
   - Retencao para reduzir substituicoes (se taxa alta)
   - Otimizacao de carga de recrutadores
   - Parcerias locais (SINE, CIEE, universidades) - especificas por regiao

2. PLANO DE ACAO 90 DIAS (4 fases): Cada fase com 10-15 frases. CADA FASE traz acoes NOVAS (nao repita acao de fase anterior). Cite localidades e empresas especificas. Calcule investimento e retorno de cada fase.

3. ROI: Calculos REAIS. Cada iniciativa com investimento, retorno e ROI calculados com numeros dos dados.

4. TOP 5 ACOES: As 5 acoes mais urgentes, CADA UMA diferente, com responsavel, prazo e impacto quantificado.

5. CONCLUSAO: Cenario pessimista (nada muda), base (50% execucao) e otimista (100% execucao) com numeros.

Retorne JSON VALIDO:
{
  "strategies": [
    {
      "title": "Nome especifico da estrategia",
      "priority": "URGENTE|ALTA|MEDIA",
      "items": ["acao 1 ultra-especifica com quem/como/quando/investimento/resultado", "acao 2...", "acao 3...", "acao 4..."],
      "impact": "Impacto calculado: XX contratacoes, R$ XXK/mes recuperado, ROI XX:1"
    }
  ],
  "actionPlan": [
    {
      "period": "SEMANA 1-2",
      "title": "titulo da fase",
      "dateRange": "Dias 1-14 | Meta: XX contratacoes",
      "text": "10-15 frases detalhadas com acoes especificas por localidade e empresa"
    }
  ],
  "planGoal": "meta numerica clara",
  "planGoalDesc": "6-8 frases sobre transformacao esperada",
  "roiRecovery": "R$ XXK/mes",
  "roiRecoveryDesc": "calculo detalhado do retorno",
  "roiInitiatives": [
    {"name": "nome", "investment": "R$ valor", "returnExpected": "resultado", "roi": "XX:1"}
  ],
  "roiTotalInvestment": "R$ total",
  "roiTotalHires": "XX contratacoes",
  "roiTotalROI": "XX:1",
  "roiMetrics": [
    {"value": "numero", "label": "nome da metrica", "desc": "explicacao"}
  ],
  "roiOptimisticScenario": "cenario com 100% execucao e numeros",
  "conclusionSummary": "8-12 frases com 3 cenarios (pessimista/base/otimista) com numeros DIFERENTES",
  "top5Actions": [
    {"action": "acao especifica", "responsible": "cargo", "deadline": "prazo", "impact": "impacto quantificado"}
  ],
  "governanceMeetings": ["reuniao 1 especifica", "reuniao 2..."],
  "governanceKPIs": ["KPI 1 com meta numerica", "KPI 2..."],
  "finalGoal": "meta final em 1 frase",
  "finalGoalDesc": "descricao da visao de futuro"
}

REGRAS:
- strategies: 4-6 estrategias, cada uma DIFERENTE
- actionPlan: 4 fases, cada uma com acoes NOVAS (nao repetir entre fases)
- top5Actions: 5 acoes DISTINTAS e URGENTES
- roiInitiatives: 4-6 iniciativas com calculos REAIS
- PROIBIDO repetir mesma acao/solucao em secoes diferentes
- Responda APENAS com JSON valido`;

    console.log(`[AI Report] Call 2: Strategic Planning starting (max_tokens: ${maxOutputTokens})...`);
    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: 0.4,
      max_tokens: maxOutputTokens,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const usage = response.usage;
    console.log(`[AI Report] Call 2: Received ${content.length} chars | Tokens used: input=${usage?.prompt_tokens || '?'}, output=${usage?.completion_tokens || '?'}, total=${usage?.total_tokens || '?'}`);
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      strategies: Array.isArray(parsed.strategies) ? parsed.strategies : [],
      actionPlan: Array.isArray(parsed.actionPlan) ? parsed.actionPlan : [],
      planGoal: parsed.planGoal || '',
      planGoalDesc: parsed.planGoalDesc || '',
      roiRecovery: parsed.roiRecovery || '',
      roiRecoveryDesc: parsed.roiRecoveryDesc || '',
      roiInitiatives: Array.isArray(parsed.roiInitiatives) ? parsed.roiInitiatives : [],
      roiTotalInvestment: parsed.roiTotalInvestment || '',
      roiTotalHires: parsed.roiTotalHires || '',
      roiTotalROI: parsed.roiTotalROI || '',
      roiMetrics: Array.isArray(parsed.roiMetrics) ? parsed.roiMetrics : [],
      roiOptimisticScenario: parsed.roiOptimisticScenario || '',
      conclusionSummary: parsed.conclusionSummary || '',
      top5Actions: Array.isArray(parsed.top5Actions) ? parsed.top5Actions : [],
      governanceMeetings: Array.isArray(parsed.governanceMeetings) ? parsed.governanceMeetings : [],
      governanceKPIs: Array.isArray(parsed.governanceKPIs) ? parsed.governanceKPIs : [],
      finalGoal: parsed.finalGoal || '',
      finalGoalDesc: parsed.finalGoalDesc || '',
    };
  } catch (error) {
    console.error('[AI Report] Call 2 (Strategic Planning) failed:', error);
    return null;
  }
}
