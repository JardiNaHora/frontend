import { useSyncExternalStore } from "react";

// A hora que as telas usam. Só a demonstração troca a hora real por uma simulada, no meio de uma viagem.
const DIA = 86400000;
const NO_CEARA = 3 * 3600000;
const INICIO = (11 * 60 + 50) * 60000;
const VOLTA = 25 * 60000; // Recomeça antes de a viagem terminar, às 12:20.
const ouvintes = new Set();
let simulado = null;

export const horaAtual = () =>
  new Date(simulado ? simulado.inicio + ((Date.now() - simulado.desde) % VOLTA) : Date.now());

// Liga na terça de hoje ou na próxima, às 11:50, hora do Ceará.
export const simularHorario = (ligar) => {
  simulado = null;
  if (ligar) {
    const hoje = Math.floor((Date.now() - NO_CEARA) / DIA);
    const terca = hoje + ((9 - new Date(hoje * DIA).getUTCDay()) % 7);
    simulado = { inicio: terca * DIA + INICIO + NO_CEARA, desde: Date.now() };
  }
  ouvintes.forEach((avisar) => avisar());
};

const ouvir = (avisar) => { ouvintes.add(avisar); return () => ouvintes.delete(avisar); };
export const useHorarioSimulado = () => useSyncExternalStore(ouvir, () => Boolean(simulado));
