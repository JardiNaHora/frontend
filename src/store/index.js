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

const ocorrencias = createSlice({
  name: "ocorrencias",
  initialState: [],
  reducers: {
    registrou: (state, { payload }) => [...state, payload],
    desfez: (state) => state.slice(0, -1),
  },
});

export const { entrou, saiu, falhou, contouAvisos, segurou, soltou } = sessao.actions;
export const { registrou, desfez } = ocorrencias.actions;

export const criarStore = () =>
  configureStore({ reducer: { sessao: sessao.reducer, ocorrencias: ocorrencias.reducer } });
