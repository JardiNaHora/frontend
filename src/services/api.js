import axios from 'axios';

// URL base do backend vinda de variável de ambiente (Create React App usa REACT_APP_*)
const BASE_URL = import.meta.env.REACT_APP_BACKEND_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// Sem sessão, a API desvia para a página de entrada, e a resposta chega como HTML com status 200.
// Sem esta checagem, uma gravação que não aconteceu pareceria um sucesso.
const ehPagina = (data) => typeof data === "string" && /^\s*<(!doctype|html)/i.test(data);
const encerrada = (config, motivo) => {
  if (config?.url !== "/home/auth") window.dispatchEvent(new Event("sessao-encerrada"));
  return Promise.reject(motivo);
};
api.interceptors.response.use(
  (resposta) => (ehPagina(resposta.data) ? encerrada(resposta.config, new Error("Sessão encerrada")) : resposta),
  (falha) => (falha.response?.status === 401 ? encerrada(falha.config, falha) : Promise.reject(falha))
);

export default api;
