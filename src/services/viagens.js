import api from "./api";
import { dataCompleta } from "./datas";

// Datas "AAAA-MM-DD". A API espera DD/MM/AAAA HH:MM.
export async function buscarViagens(de, ate) {
  const { data } = await api.get("/travel/byDateRange", {
    params: { startDate: `${dataCompleta(de)} 00:00`, endDate: `${dataCompleta(ate)} 23:59` },
  });
  return [...data].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export const somar = (viagens) => ({
  viagens: viagens.reduce((total, v) => total + v.numberOfTrips, 0),
  km: viagens.reduce((total, v) => total + v.distanceTraveled, 0),
});
