import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { getCacheConfigForEndpoint, cacheProfiles } from "./cacheConfig";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage = res.statusText;
    try {
      const text = await res.text();
      if (text) {
        try {
          const json = JSON.parse(text);
          errorMessage = json.message || text;
        } catch {
          errorMessage = text;
        }
      }
    } catch (e) {
      console.error("Error parsing error response:", e);
    }
    throw new Error(errorMessage);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Join all queryKey parts with "/" to build the URL
    // Example: ["/api/permissions/menu", "userId", "accessible"] -> "/api/permissions/menu/userId/accessible"
    const url = queryKey.join("/");
    const res = await fetch(url, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/**
 * QueryClient com configuração inteligente de cache
 * 
 * Usa perfis de cache diferentes baseados no tipo de endpoint:
 * - realtime: 10s (Kanban, Dashboard)
 * - frequent: 30s (Vagas, Candidatos)
 * - standard: 1min (Detalhes, Histórico)
 * - static: 5min (Empresas, Configurações)
 * - session: 10min (Usuário logado, Permissões)
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      // Configurações default (frequent profile)
      staleTime: cacheProfiles.frequent.staleTime,
      gcTime: cacheProfiles.frequent.cacheTime,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: false,
      retry: 2,
      // Configuração para evitar refetch desnecessário em navegação
      refetchOnMount: true,
    },
    mutations: {
      retry: false,
      // Após mutation, invalida queries relacionadas automaticamente
      onSuccess: () => {
        // As invalidações específicas devem ser feitas em cada mutation
      },
    },
  },
});

/**
 * Helper para criar opções de query com cache automático baseado no endpoint
 * Uso: useQuery({ queryKey: ['/api/jobs'], ...withAutoCache('/api/jobs') })
 */
export function withAutoCache(endpoint: string) {
  const config = getCacheConfigForEndpoint(endpoint);
  return {
    staleTime: config.staleTime,
    gcTime: config.cacheTime,
    refetchOnWindowFocus: config.refetchOnWindowFocus,
    refetchOnReconnect: config.refetchOnReconnect,
    retry: config.retry,
  };
}

/**
 * Invalida todas as queries de um determinado tipo
 * Útil após mutations que afetam múltiplas queries
 */
export function invalidateRelatedQueries(patterns: string[]) {
  patterns.forEach(pattern => {
    queryClient.invalidateQueries({ 
      predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith(pattern);
      }
    });
  });
}

/**
 * Invalida todas as queries de dados dinâmicos (realtime + frequent)
 * Útil para refresh geral após ações importantes
 */
export function invalidateDynamicQueries() {
  invalidateRelatedQueries([
    '/api/applications',
    '/api/jobs',
    '/api/candidates',
    '/api/dashboard',
    '/api/notifications',
  ]);
}

/**
 * Prefetch de dados estáticos no início da sessão
 * Melhora a experiência de navegação
 */
export async function prefetchStaticData() {
  const staticEndpoints = [
    '/api/companies',
    '/api/professions',
    '/api/divisions',
  ];

  const config = cacheProfiles.static;
  
  await Promise.all(
    staticEndpoints.map(endpoint =>
      queryClient.prefetchQuery({
        queryKey: [endpoint],
        queryFn: async () => {
          const res = await fetch(endpoint, { credentials: 'include' });
          if (!res.ok) throw new Error('Failed to fetch');
          return res.json();
        },
        staleTime: config.staleTime,
        gcTime: config.cacheTime,
      })
    )
  );
}
