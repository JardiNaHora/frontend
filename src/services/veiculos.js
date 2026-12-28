import api from "./api";

export const buscarVeiculos = () => api.get("/vehicle?size=200&sort=name").then(({ data }) => data.content || []);

// A última posição conhecida de cada veículo. Só para quem entrou.
export const buscarFrota = () => api.get("/vehicle/all/current-locations").then(({ data }) =>
  [...(data || [])].sort((a, b) => (a.vehicleName || "").localeCompare(b.vehicleName || "", "pt-BR", { numeric: true })));

const tempo = (segundos) => {
  const minutos = Math.max(1, Math.round(segundos / 60));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? "1 dia" : `${dias} dias`;
};
export const naRua = (veiculo) => veiculo.status === "online" && veiculo.latitude !== null && veiculo.longitude !== null;
export const situacaoDoVeiculo = (veiculo) => (naRua(veiculo) ? "enviando a posição" : `sem sinal há ${tempo(veiculo.secondsSinceLastUpdate)}`);
