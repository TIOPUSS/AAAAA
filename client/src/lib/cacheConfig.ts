/**
 * Configuração centralizada de cache para TanStack Query
 * 
 * Este arquivo define diferentes perfis de cache baseados na volatilidade dos dados.
 * Cada perfil tem configurações específicas de staleTime, cacheTime e refetch behavior.
 */

export type CacheProfile = 'realtime' | 'frequent' | 'standard' | 'static' | 'session';

export interface CacheConfig {
  staleTime: number;
  cacheTime: number;
  refetchOnWindowFocus: boolean;
  refetchOnReconnect: boolean;
  refetchInterval?: number | false;
  retry: number | boolean;
}

/**
 * Perfis de cache organizados por volatilidade dos dados
 */
export const cacheProfiles: Record<CacheProfile, CacheConfig> = {
  /**
   * REALTIME - Dados que mudam muito frequentemente
   * Uso: Kanban, Dashboard, notificações, contadores
   * staleTime: 10 segundos
   */
  realtime: {
    staleTime: 10 * 1000, // 10 segundos
    cacheTime: 60 * 1000, // 1 minuto
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
    retry: 1,
  },

  /**
   * FREQUENT - Dados que mudam com frequência média
   * Uso: Lista de vagas, candidatos, applications
   * staleTime: 30 segundos
   */
  frequent: {
    staleTime: 30 * 1000, // 30 segundos
    cacheTime: 2 * 60 * 1000, // 2 minutos
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
    retry: 2,
  },

  /**
   * STANDARD - Dados com volatilidade padrão
   * Uso: Detalhes de vagas, perfis de usuários, histórico
   * staleTime: 1 minuto
   */
  standard: {
    staleTime: 60 * 1000, // 1 minuto
    cacheTime: 5 * 60 * 1000, // 5 minutos
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
    retry: 2,
  },

  /**
   * STATIC - Dados que raramente mudam
   * Uso: Empresas, profissões, centros de custo, divisões, configurações
   * staleTime: 5 minutos
   */
  static: {
    staleTime: 5 * 60 * 1000, // 5 minutos
    cacheTime: 30 * 60 * 1000, // 30 minutos
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    refetchInterval: false,
    retry: 3,
  },

  /**
   * SESSION - Dados que duram a sessão inteira
   * Uso: Dados do usuário logado, permissões, menus
   * staleTime: 10 minutos
   */
  session: {
    staleTime: 10 * 60 * 1000, // 10 minutos
    cacheTime: 60 * 60 * 1000, // 1 hora
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    retry: 3,
  },
};

/**
 * Mapeamento de endpoints para perfis de cache
 * Isso permite configuração automática baseada na URL
 */
export const endpointCacheMapping: Record<string, CacheProfile> = {
  // Realtime - dados muito dinâmicos
  '/api/applications': 'realtime',
  '/api/dashboard': 'realtime',
  '/api/notifications': 'realtime',
  '/api/approval-requests': 'realtime',
  
  // Frequent - listas que mudam com frequência
  '/api/jobs': 'frequent',
  '/api/candidates': 'frequent',
  '/api/interviews': 'frequent',
  
  // Standard - detalhes e histórico
  '/api/job-approval-history': 'standard',
  '/api/users': 'standard',
  
  // Static - dados de configuração
  '/api/companies': 'static',
  '/api/professions': 'static',
  '/api/cost-centers': 'static',
  '/api/clients': 'static',
  '/api/divisions': 'static',
  '/api/work-positions': 'static',
  '/api/kanban-boards': 'static',
  '/api/kanban-stages': 'static',
  '/api/approval-workflows': 'static',
  '/api/email-settings': 'static',
  '/api/system-settings': 'static',
  
  // Session - dados do usuário
  '/api/user': 'session',
  '/api/user/permissions': 'session',
  '/api/user/menus': 'session',
};

/**
 * Obtém a configuração de cache para um endpoint específico
 */
export function getCacheConfigForEndpoint(endpoint: string): CacheConfig {
  // Verifica mapeamento exato primeiro
  if (endpointCacheMapping[endpoint]) {
    return cacheProfiles[endpointCacheMapping[endpoint]];
  }
  
  // Verifica prefixos para endpoints com parâmetros
  for (const [mappedEndpoint, profile] of Object.entries(endpointCacheMapping)) {
    if (endpoint.startsWith(mappedEndpoint)) {
      return cacheProfiles[profile];
    }
  }
  
  // Default: perfil standard
  return cacheProfiles.standard;
}

/**
 * Helper para criar opções de query com cache profile
 */
export function withCacheProfile(profile: CacheProfile) {
  return cacheProfiles[profile];
}

/**
 * Constantes de tempo para uso em queries customizadas
 */
export const CacheTime = {
  SECONDS_10: 10 * 1000,
  SECONDS_30: 30 * 1000,
  MINUTE_1: 60 * 1000,
  MINUTES_2: 2 * 60 * 1000,
  MINUTES_5: 5 * 60 * 1000,
  MINUTES_10: 10 * 60 * 1000,
  MINUTES_30: 30 * 60 * 1000,
  HOUR_1: 60 * 60 * 1000,
} as const;
