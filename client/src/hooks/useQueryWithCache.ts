import { useQuery, UseQueryOptions, UseQueryResult } from "@tanstack/react-query";
import { getCacheConfigForEndpoint, CacheProfile, cacheProfiles } from "@/lib/cacheConfig";

type QueryKeyType = readonly unknown[];

interface UseQueryWithCacheOptions<TData, TError = Error> 
  extends Omit<UseQueryOptions<TData, TError, TData, QueryKeyType>, 'queryKey'> {
  endpoint: string;
  queryKey?: QueryKeyType;
  cacheProfile?: CacheProfile;
}

/**
 * Hook customizado que aplica configurações de cache automaticamente
 * baseado no endpoint ou perfil especificado
 * 
 * @example
 * // Cache automático baseado no endpoint
 * const { data } = useQueryWithCache<Job[]>({ endpoint: '/api/jobs' });
 * 
 * @example
 * // Cache com perfil específico
 * const { data } = useQueryWithCache<Company[]>({ 
 *   endpoint: '/api/companies',
 *   cacheProfile: 'static'
 * });
 * 
 * @example
 * // Com query key customizada
 * const { data } = useQueryWithCache<Job[]>({ 
 *   endpoint: '/api/jobs',
 *   queryKey: ['/api/jobs', { status: 'open' }]
 * });
 */
export function useQueryWithCache<TData, TError = Error>({
  endpoint,
  queryKey,
  cacheProfile,
  ...options
}: UseQueryWithCacheOptions<TData, TError>): UseQueryResult<TData, TError> {
  const config = cacheProfile 
    ? cacheProfiles[cacheProfile] 
    : getCacheConfigForEndpoint(endpoint);

  return useQuery<TData, TError, TData, QueryKeyType>({
    queryKey: queryKey || [endpoint],
    queryFn: async () => {
      const res = await fetch(endpoint, { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`Failed to fetch ${endpoint}`);
      }
      return res.json();
    },
    staleTime: config.staleTime,
    gcTime: config.cacheTime,
    refetchOnWindowFocus: config.refetchOnWindowFocus,
    refetchOnReconnect: config.refetchOnReconnect,
    retry: config.retry,
    ...options,
  });
}

/**
 * Hook para dados em tempo real (Kanban, Dashboard)
 */
export function useRealtimeQuery<TData>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TData, Error, TData, QueryKeyType>, 'queryKey'>
) {
  return useQueryWithCache<TData>({
    endpoint,
    cacheProfile: 'realtime',
    ...options,
  });
}

/**
 * Hook para dados frequentemente atualizados (Vagas, Candidatos)
 */
export function useFrequentQuery<TData>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TData, Error, TData, QueryKeyType>, 'queryKey'>
) {
  return useQueryWithCache<TData>({
    endpoint,
    cacheProfile: 'frequent',
    ...options,
  });
}

/**
 * Hook para dados estáticos (Empresas, Configurações)
 */
export function useStaticQuery<TData>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TData, Error, TData, QueryKeyType>, 'queryKey'>
) {
  return useQueryWithCache<TData>({
    endpoint,
    cacheProfile: 'static',
    ...options,
  });
}

/**
 * Hook para dados de sessão (Usuário, Permissões)
 */
export function useSessionQuery<TData>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TData, Error, TData, QueryKeyType>, 'queryKey'>
) {
  return useQueryWithCache<TData>({
    endpoint,
    cacheProfile: 'session',
    ...options,
  });
}
