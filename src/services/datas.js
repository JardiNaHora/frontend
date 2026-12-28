import { agoraNoCampus, somarDias } from "./horarios";

const formatar = (opcoes) => (dia) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...opcoes }).format(new Date(dia));

export const dataCurta = formatar({ day: "2-digit", month: "2-digit" });
export const dataCompleta = formatar({ day: "2-digit", month: "2-digit", year: "numeric" });
export const dataPorExtenso = formatar({ weekday: "long", day: "numeric", month: "long" });
export const diaCurto = (dia) => formatar({ weekday: "short" })(dia).replace(".", "");

// "Hoje, 11:52", "Ontem, 18:20" ou "24/12/2026, 07:05", na hora do Ceará.
export const diaEHora = (instante) => {
  const { dia, hora } = agoraNoCampus(new Date(instante));
  const hoje = agoraNoCampus().dia;
  return `${dia === hoje ? "Hoje" : dia === somarDias(hoje, -1) ? "Ontem" : dataCompleta(dia)}, ${hora}`;
};
