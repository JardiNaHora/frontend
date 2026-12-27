import { horaAtual } from "./relogio";

// Quadro de horários do projeto, de 2023. A API ainda não guarda horários.
export const QUADRO = [
  ["07:00", "08:00", 4, "CAMPUS"],
  ["09:45", "09:55", 1, "METRO"],
  ["11:45", "12:20", 4, "METRO"],
  ["13:00", "13:40", 3, "CAMPUS"],
  ["15:30", "16:00", 3, "METRO"],
  ["17:30", "18:05", 3, "METRO"],
  ["18:20", "18:40", 2, "CAMPUS"],
  ["20:10", "20:20", 1, "METRO"],
  ["21:45", "21:55", 1, "METRO"],
].map(([inicio, fim, viagens, destino]) => ({ inicio, fim, viagens, destino }));

export const DESTINOS = { CAMPUS: "Para o campus", METRO: "Para o metrô" };

// O campus fica no Ceará: UTC-3 o ano todo. Datas aqui são textos "AAAA-MM-DD".
export function agoraNoCampus(agora = horaAtual()) {
  const texto = new Date(agora.getTime() - 3 * 3600000).toISOString();
  return { dia: texto.slice(0, 10), hora: texto.slice(11, 16) };
}

export const somarDias = (dia, quantos) =>
  new Date(Date.parse(dia) + quantos * 86400000).toISOString().slice(0, 10);

export const diaDaSemana = (dia) => new Date(dia).getUTCDay();

// Segunda a sexta da semana do dia. No sábado e no domingo, a semana seguinte.
export function diasUteis(dia) {
  const semana = diaDaSemana(dia);
  const segunda = somarDias(dia, semana === 6 ? 2 : 1 - semana);
  return [0, 1, 2, 3, 4].map((i) => somarDias(segunda, i));
}

export function horariosDoDia(dia, ocorrencias = []) {
  const fimDeSemana = [0, 6].includes(diaDaSemana(dia));
  if (fimDeSemana) return [];
  let lista = QUADRO;
  for (const o of ocorrencias.filter((item) => item.de <= dia && dia <= item.ate)) {
    lista =
      o.tipo === "ADICIONAR"
        ? [...lista, { inicio: o.inicio, fim: o.fim, viagens: o.viagens, destino: o.destino, extra: true }]
        : lista.map((h) => (h.inicio < o.fim && h.fim > o.inicio ? { ...h, cancelado: true } : h));
  }
  return [...lista].sort((a, b) => a.inicio.localeCompare(b.inicio));
}

// Diz por que a ocorrência não mudaria nada. Vazio quando ela vale.
export function problemaDaOcorrencia(o) {
  let dia = o.de;
  while (dia <= o.ate && [0, 6].includes(diaDaSemana(dia))) dia = somarDias(dia, 1);
  if (dia > o.ate) return { campo: "de", texto: "Escolha pelo menos um dia de segunda a sexta." };
  if (o.fim <= o.inicio) return { campo: "fim", texto: "O fim precisa ser depois do início." };
  if (o.tipo === "REMOVER" && !horariosDoDia(dia, [{ ...o, de: dia, ate: dia }]).some((h) => h.cancelado))
    return { campo: "inicio", texto: "Não há viagens nesse intervalo. Confira os horários." };
  return null;
}

// Primeiro horário que ainda não terminou, em até uma semana.
export function proximoHorario({ dia, hora }, ocorrencias = [], destino) {
  for (let i = 0; i <= 7; i++) {
    const data = somarDias(dia, i);
    const achado = horariosDoDia(data, ocorrencias).find(
      (h) => !h.cancelado && (!destino || h.destino === destino) && (i > 0 || h.fim > hora)
    );
    if (achado) return { ...achado, dia: data, agora: i === 0 && achado.inicio <= hora };
  }
  return null;
}
