import api from "./api";
import { agoraNoCampus } from "./horarios";
import { CAMPUS, METRO } from "./mapa";
import { horaAtual } from "./relogio";

// Até 30 segundos, a API considera a posição atual (FRESH, em PositionService).
const ATUAL = 30000;

// Sem sinal do ônibus, a API responde sem corpo. `momento` é a hora da posição no relógio deste aparelho:
// a idade vem da hora do servidor, para um relógio errado no celular não mudar o resultado.
export const buscarPosicao = () => api.get("/position").then(({ data, headers }) => {
  if (!data) return null;
  const servidor = Date.parse(headers?.date) || Date.now();
  const idade = data.updatedAt ? Math.max(0, servidor - Date.parse(data.updatedAt)) : null;
  return { ...data, momento: idade === null ? null : Date.now() - idade };
});

export const ehAtual = ({ momento }) => momento === null || Date.now() - momento <= ATUAL;
export const horaDaPosicao = ({ momento }) => agoraNoCampus(new Date(horaAtual().getTime() - (Date.now() - momento))).hora;
export const haQuanto = ({ momento }) => {
  const segundos = Math.max(1, Math.round((Date.now() - momento) / 1000));
  if (segundos < 60) return `há ${segundos} s`;
  const minutos = Math.floor(segundos / 60);
  return minutos < 60 ? `há ${minutos} min` : `há ${Math.floor(minutos / 60)} h`;
};

// Distância em metros, boa para um trajeto de 1 km.
const distancia = ([lat, lng], ponto) => {
  const grau = 111320;
  return Math.hypot((ponto.lat - lat) * grau, (ponto.lng - lng) * grau * Math.cos((lat * Math.PI) / 180));
};
// Perto é até um terço do trajeto. Muito fora da linha entre as paradas, não diz que está no caminho.
export const lugarDoOnibus = (posicao) => {
  const trajeto = distancia(CAMPUS, { lat: METRO[0], lng: METRO[1] });
  const doCampus = distancia(CAMPUS, posicao);
  const doMetro = distancia(METRO, posicao);
  if (doMetro <= trajeto / 3) return "Perto do metrô";
  if (doCampus <= trajeto / 3) return "Perto do campus";
  return doCampus + doMetro <= trajeto * 1.5 ? "No meio do caminho" : "Fora do trajeto";
};
