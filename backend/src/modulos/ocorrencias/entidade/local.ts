import { LocalInvalidoErro } from './erros';

/**
 * Atributo `local` de E-OCORRÊNCIA (Diagrama de Classes de Entidades).
 *
 * O diagrama tipa `local` como int; na implementação ele é o ponto do GPS
 * (RFC_02: localização do dispositivo ou escolhida no mapa) mais o endereço
 * e o bairro, que permitem filtrar por localização (RN07).
 */
export interface Local {
  latitude: number;
  longitude: number;
  endereco?: string | null;
  bairro?: string | null;
}

/** Regra do atributo local: coordenadas válidas no globo. */
export function validarLocal(local: Local): Local {
  const { latitude, longitude } = local;
  const valido =
    Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
  if (!valido) throw new LocalInvalidoErro();
  return {
    latitude,
    longitude,
    endereco: local.endereco?.trim() || null,
    bairro: local.bairro?.trim() || null,
  };
}

/** Distância em metros entre dois locais (fórmula de Haversine). */
export function distanciaEmMetros(a: Local, b: Local): number {
  const raioTerra = 6_371_000;
  const rad = (graus: number) => (graus * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * raioTerra * Math.asin(Math.sqrt(h));
}
