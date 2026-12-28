import { configureStore, createSlice } from "@reduxjs/toolkit";

const sessao = createSlice({
  name: "sessao",
  // estado: "carregando" | "dentro" | "fora" | "erro"
  initialState: { estado: "carregando", nome: "", admin: false, naoLidas: 0, segurados: 0 },
  reducers: {
    entrou: (_, { payload }) => ({ ...payload, estado: "dentro", naoLidas: 0, segurados: 0 }),
    saiu: (state) => ({ ...state, estado: "fora" }),
    falhou: (state) => ({ ...state, estado: "erro" }),
    contouAvisos: (state, { payload }) => ({ ...state, naoLidas: payload }),
    // Avisos marcados na tela que a API ainda conta como novos.
    segurou: (state) => ({ ...state, segurados: state.segurados + 1 }),
    soltou: (state) => ({ ...state, segurados: Math.max(0, state.segurados - 1) }),
  },
});

// A API omite os zeros do fim: "10:00:00Z", "10:00:00.5Z". Com nove casas, a comparação de texto vale.
const instante = (texto) => {
  const [segundos, fracao = ""] = texto.replace("Z", "").split(".");
  return segundos + fracao.padEnd(9, "0");
};

const ocorrencias = createSlice({
  name: "ocorrencias",
  initialState: [],
  reducers: {
    carregou: (_, { payload }) => payload,
    // Na ordem de registro: ela muda o resultado quando duas ocorrências se cruzam.
    registrou: (state, { payload }) =>
      [...state.filter((o) => o.id !== payload.id), payload].sort((a, b) => (instante(a.criada) < instante(b.criada) ? -1 : 1)),
    apagou: (state, { payload }) => state.filter((ocorrencia) => ocorrencia.id !== payload),
  },
});

export const { entrou, saiu, falhou, contouAvisos, segurou, soltou } = sessao.actions;
export const { carregou, registrou, apagou } = ocorrencias.actions;

export const criarStore = () =>
  configureStore({ reducer: { sessao: sessao.reducer, ocorrencias: ocorrencias.reducer } });
