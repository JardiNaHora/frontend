// O que fica guardado neste aparelho. Com o armazenamento bloqueado ou cheio, o painel funciona sem ele.
const PREFIXO = "jardinahora:";

export const ler = (nome) => {
  try { return JSON.parse(localStorage.getItem(PREFIXO + nome)); } catch { return null; }
};
export const guardar = (nome, valor) => {
  try { localStorage.setItem(PREFIXO + nome, JSON.stringify(valor)); return true; } catch { return false; }
};
export const esquecer = (nome) => {
  try { localStorage.removeItem(PREFIXO + nome); } catch { /* nada a apagar */ }
};
export const esquecerRascunhos = () => {
  try {
    Object.keys(localStorage).filter((nome) => nome.startsWith(`${PREFIXO}rascunho:`)).forEach((nome) => localStorage.removeItem(nome));
  } catch { /* nada a apagar */ }
};
