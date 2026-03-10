import { useQuery } from "@tanstack/react-query";

interface IBGECity {
  id: number;
  nome: string;
  microrregiao?: {
    mesorregiao?: {
      UF?: {
        sigla: string;
      };
    };
  };
}

interface IBGEState {
  id: number;
  sigla: string;
  nome: string;
}

const STATE_CODE_MAP: Record<string, number> = {
  AC: 12, AL: 27, AP: 16, AM: 13, BA: 29, CE: 23, DF: 53, ES: 32,
  GO: 52, MA: 21, MT: 51, MS: 50, MG: 31, PA: 15, PB: 25, PR: 41,
  PE: 26, PI: 22, RJ: 33, RN: 24, RS: 43, RO: 11, RR: 14, SC: 42,
  SP: 35, SE: 28, TO: 17
};

async function fetchCitiesByState(stateCode: string): Promise<string[]> {
  const stateId = STATE_CODE_MAP[stateCode.toUpperCase()];
  if (!stateId) {
    return [];
  }

  const response = await fetch(
    `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${stateId}/municipios?orderBy=nome`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch cities from IBGE");
  }

  const cities: IBGECity[] = await response.json();
  return cities.map((city) => city.nome);
}

export function useIBGECities(stateCode: string | undefined) {
  return useQuery({
    queryKey: ["ibge-cities", stateCode],
    queryFn: () => fetchCitiesByState(stateCode!),
    enabled: !!stateCode,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours - cities don't change often
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days cache
  });
}

export function useIBGEStates() {
  return useQuery({
    queryKey: ["ibge-states"],
    queryFn: async (): Promise<IBGEState[]> => {
      const response = await fetch(
        "https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome"
      );
      if (!response.ok) {
        throw new Error("Failed to fetch states from IBGE");
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 60 * 24 * 30, // 30 days
  });
}

async function fetchAllCities(): Promise<string[]> {
  const response = await fetch(
    "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome"
  );

  if (!response.ok) {
    throw new Error("Failed to fetch all cities from IBGE");
  }

  const cities: IBGECity[] = await response.json();
  return cities.map((city) => {
    const uf = city.microrregiao?.mesorregiao?.UF?.sigla;
    return uf ? `${city.nome} - ${uf}` : city.nome;
  });
}

export function useAllIBGECities() {
  return useQuery({
    queryKey: ["ibge-all-cities"],
    queryFn: fetchAllCities,
    staleTime: 1000 * 60 * 60 * 24 * 7, // 7 days
    gcTime: 1000 * 60 * 60 * 24 * 30, // 30 days cache
  });
}
