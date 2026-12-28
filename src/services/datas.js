const formatar = (opcoes) => (dia) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...opcoes }).format(new Date(dia));

export const dataCurta = formatar({ day: "2-digit", month: "2-digit" });
export const dataCompleta = formatar({ day: "2-digit", month: "2-digit", year: "numeric" });
export const dataPorExtenso = formatar({ weekday: "long", day: "numeric", month: "long" });
export const diaCurto = (dia) => formatar({ weekday: "short" })(dia).replace(".", "");
