import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { apagou, carregou, registrou } from "../store";
import api from "./api";

const CAMINHO = "/special-occurrence";

export const daApi = (o) => ({
  id: o.id, tipo: o.type === "ADD" ? "ADICIONAR" : "REMOVER", de: o.startDate, ate: o.endDate, inicio: o.startTime, fim: o.endTime,
  destino: o.destination, viagens: o.numberOfTrips, motivo: o.reason, criada: o.createdAt,
});
const paraApi = (o) => ({
  type: o.tipo === "ADICIONAR" ? "ADD" : "REMOVE", startDate: o.de, endDate: o.ate, startTime: o.inicio, endTime: o.fim,
  reason: o.motivo, createdAt: o.criada,
  ...(o.tipo === "ADICIONAR" && { destination: o.destino, numberOfTrips: Number(o.viagens) }),
});

// Conta as gravações: uma lista pedida antes de uma gravação já nasce velha e é descartada.
let gravacoes = 0;

// Com `criada`, a ocorrência apagada volta à mesma ordem.
export const registrarOcorrencia = (ocorrencia) => async (dispatch) => {
  const { data } = await api.post(CAMINHO, paraApi(ocorrencia));
  gravacoes += 1;
  return dispatch(registrou(daApi(data))).payload;
};

export const apagarOcorrencia = (id) => async (dispatch) => {
  await api.delete(`${CAMINHO}/${id}`);
  gravacoes += 1;
  dispatch(apagou(id));
};

const carregarOcorrencias = () => async (dispatch) => {
  const antes = gravacoes;
  const { data } = await api.get(CAMINHO);
  if (antes === gravacoes) dispatch(carregou(data.map(daApi)));
};

// Busca ao abrir a tela e ao voltar para a aba. Quem não entrou não pode ler: ali, nada é pedido.
export const useOcorrencias = () => {
  const dispatch = useDispatch();
  const ocorrencias = useSelector((state) => state.ocorrencias);
  const dentro = useSelector((state) => state.sessao.estado === "dentro");
  const [falhou, setFalhou] = useState(false);
  const carregar = useCallback(
    () => dispatch(carregarOcorrencias()).then(() => setFalhou(false), () => setFalhou(true)),
    [dispatch]
  );
  useEffect(() => {
    if (!dentro) return undefined;
    carregar();
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar, dentro]);
  return { ocorrencias, falhou, carregar };
};
