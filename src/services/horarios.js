import { horaAtual } from "./relogio";

// Horários da Jardineira no site do campus, vistos em 27/12/2026. A API ainda não guarda horários.
// https://portal.ifce.edu.br/campus/maracanau/o-campus/ não diz quantas viagens há em cada horário.
export const QUADRO = [
  ["07:00", "08:15", "CAMPUS"],
  ["09:45", "10:00", "METRO"],
  ["10:00", "10:15", "CAMPUS"],
  ["11:40", "12:20", "METRO"],
  ["13:00", "13:40", "CAMPUS"],
  ["15:30", "16:15", "METRO"],
  ["17:00", "18:05", "METRO"],
  ["18:20", "18:30", "CAMPUS"],
  ["20:10", "20:35", "METRO"],
  ["21:45", "22:00", "METRO"],
].map(([inicio, fim, destino]) => ({ inicio, fim, destino }));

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

// Viagens canceladas que a pessoa ainda esperaria: hoje e no dia da próxima viagem, antes dela.
// Com `porComecar`, a próxima é a que ainda não começou.
export function canceladasAntes({ dia, hora }, ocorrencias = [], destino, porComecar = false) {
  const proximo = proximoHorario({ dia, hora }, ocorrencias, destino, porComecar);
  const dias = [...new Set([dia, proximo?.dia || dia])];
  // Uma viagem extra pode ter a mesma hora de uma do quadro: a hora aparece uma vez.
  return dias.flatMap((data) => horariosDoDia(data, ocorrencias)
    .filter((h) => h.cancelado && h.destino === destino && (data > dia || h.fim > hora) && (data !== proximo?.dia || h.inicio < proximo.inicio))
    .filter((h, i, lista) => lista.findIndex((outra) => outra.inicio === h.inicio) === i)
    .map((h) => ({ ...h, dia: data })));
}

// Quanto falta, em minutos, para uma viagem de hoje começar.
export const faltam = (inicio, hora) => {
  const minutos = (texto) => Number(texto.slice(0, 2)) * 60 + Number(texto.slice(3));
  const total = minutos(inicio) - minutos(hora);
  const [horas, resto] = [Math.floor(total / 60), total % 60];
  return `em ${[horas && `${horas} h`, resto && `${resto} min`].filter(Boolean).join(" ")}`;
};

// O dia inteiro de viagens: do primeiro início ao último fim, com as viagens extras do período.
export function diaInteiro(ocorrencias = [], de, ate) {
  const extras = ocorrencias.filter((o) => o.tipo === "ADICIONAR" && o.de <= ate && o.ate >= de);
  const todas = [...QUADRO, ...extras];
  return { inicio: todas.map((h) => h.inicio).sort()[0], fim: todas.map((h) => h.fim).sort().at(-1) };
}

// Primeiro horário que ainda não terminou, em até uma semana. Com `porComecar`, o primeiro que ainda não começou.
export function proximoHorario({ dia, hora }, ocorrencias = [], destino, porComecar = false) {
  for (let i = 0; i <= 7; i++) {
    const data = somarDias(dia, i);
    const achado = horariosDoDia(data, ocorrencias).find(
      (h) => !h.cancelado && (!destino || h.destino === destino) && (i > 0 || (porComecar ? h.inicio : h.fim) > hora)
    );
    if (achado) return { ...achado, dia: data, agora: i === 0 && achado.inicio <= hora };
  }
  return null;
}
