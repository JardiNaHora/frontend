import axios from 'axios';

// Publicado, o painel e a API ficam no mesmo endereço. No computador de quem desenvolve, a API está na porta 8080.
export const BASE_URL = import.meta.env.REACT_APP_BACKEND_URL || (import.meta.env.DEV ? "http://localhost:8080" : "");

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// Sem sessão, a API desvia para a página de entrada, e a resposta chega como HTML com status 200.
// Sem esta checagem, uma gravação que não aconteceu pareceria um sucesso.
// Estes pedidos não dependem da sessão: uma página no lugar da resposta é servidor fora, não sessão encerrada.
const SEM_SESSAO = ["/position", "/special-occurrence/public"];
const ehPagina = (data) => typeof data === "string" && /^\s*<(!doctype|html)/i.test(data);
const encerrada = (config, motivo) => {
  if (config?.url !== "/home/auth") window.dispatchEvent(new Event("sessao-encerrada"));
  return Promise.reject(motivo);
};
api.interceptors.response.use(
  (resposta) => {
    if (!ehPagina(resposta.data)) return resposta;
    if (SEM_SESSAO.includes(resposta.config?.url)) return Promise.reject(new Error("Sem resposta da API"));
    return encerrada(resposta.config, new Error("Sessão encerrada"));
  },
  (falha) => (falha.response?.status === 401 ? encerrada(falha.config, falha) : Promise.reject(falha))
);

export default api;
