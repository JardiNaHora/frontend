import { agoraNoCampus, diaInteiro, diasUteis, faltam, horariosDoDia, problemaDaOcorrencia, proximoHorario } from "./horarios";

const quarta = "2026-12-23";
const sabado = "2026-12-26";

test("usa a hora do Ceará, mesmo perto da meia-noite", () => {
  expect(agoraNoCampus(new Date("2026-12-24T01:30:00Z"))).toEqual({ dia: quarta, hora: "22:30" });
});

test("não há viagem no fim de semana", () => {
  expect(horariosDoDia(sabado)).toEqual([]);
});

test("a semana vai de segunda a sexta; no fim de semana mostra a próxima", () => {
  expect(diasUteis(quarta)).toEqual(["2026-12-21", "2026-12-22", quarta, "2026-12-24", "2026-12-25"]);
  expect(diasUteis(sabado)[0]).toBe("2026-12-28");
  expect(diasUteis("2026-12-27")[0]).toBe("2026-12-28");
});

test("diz se o horário já começou ou qual é o próximo", () => {
  expect(proximoHorario({ dia: quarta, hora: "07:30" })).toMatchObject({ inicio: "07:00", agora: true });
  expect(proximoHorario({ dia: quarta, hora: "08:15" })).toMatchObject({ inicio: "09:45", agora: false });
  expect(proximoHorario({ dia: quarta, hora: "08:15" }, [], "CAMPUS")).toMatchObject({ inicio: "10:00" });
});

test("depois da última viagem, aponta o próximo dia útil", () => {
  expect(proximoHorario({ dia: "2026-12-25", hora: "22:00" })).toMatchObject({ dia: "2026-12-28", inicio: "07:00" });
});

test("ocorrências cancelam ou acrescentam só nos dias marcados", () => {
  const cancelar = { tipo: "REMOVER", de: quarta, ate: quarta, inicio: "07:00", fim: "10:00" };
  const extra = { tipo: "ADICIONAR", de: quarta, ate: quarta, inicio: "22:00", fim: "22:10", viagens: 1, destino: "METRO" };
  const dia = horariosDoDia(quarta, [cancelar, extra]);
  expect(dia.filter((h) => h.cancelado).map((h) => h.inicio)).toEqual(["07:00", "09:45"]);
  expect(dia[dia.length - 1]).toMatchObject({ inicio: "22:00", extra: true });
  expect(horariosDoDia("2026-12-24", [cancelar, extra])).toHaveLength(10);
  expect(proximoHorario({ dia: quarta, hora: "06:00" }, [cancelar])).toMatchObject({ inicio: "10:00" });
});

test("cancela o horário que o intervalo atinge só em parte", () => {
  const parcial = { tipo: "REMOVER", de: quarta, ate: quarta, inicio: "07:30", fim: "08:00" };
  expect(horariosDoDia(quarta, [parcial])[0]).toMatchObject({ inicio: "07:00", cancelado: true });
});

test("recusa ocorrência que não mudaria nada", () => {
  const base = { tipo: "REMOVER", de: quarta, ate: quarta, inicio: "07:00", fim: "08:00" };
  expect(problemaDaOcorrencia(base)).toBeNull();
  expect(problemaDaOcorrencia({ ...base, inicio: "08:15", fim: "09:00" }).campo).toBe("inicio");
  expect(problemaDaOcorrencia({ ...base, tipo: "ADICIONAR", de: sabado, ate: "2026-12-27" }).campo).toBe("de");
  expect(problemaDaOcorrencia({ ...base, de: sabado, ate: "2026-12-28" })).toBeNull();
});

test("diz quanto falta em horas e minutos", () => {
  expect(["15:30", "14:50", "16:20"].map((inicio) => faltam(inicio, "14:20"))).toEqual(["em 1 h 10 min", "em 30 min", "em 2 h"]);
});

test("o dia inteiro inclui as viagens extras do período", () => {
  const extra = { tipo: "ADICIONAR", de: quarta, ate: quarta, inicio: "22:10", fim: "22:40" };
  expect(diaInteiro([extra], quarta, quarta)).toEqual({ inicio: "07:00", fim: "22:40" });
  expect(diaInteiro([extra], "2026-12-24", "2026-12-24")).toEqual({ inicio: "07:00", fim: "22:00" });
});

test("a viagem seguinte ainda não começou, mesmo que outra em andamento acabe depois", () => {
  const extra = { tipo: "ADICIONAR", de: quarta, ate: quarta, inicio: "11:45", fim: "12:40", destino: "METRO", viagens: 1 };
  expect(proximoHorario({ dia: quarta, hora: "11:50" }, [extra], "METRO", true).inicio).toBe("15:30");
});
