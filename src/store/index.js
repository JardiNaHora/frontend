import { configureStore, createSlice } from "@reduxjs/toolkit";

const sessao = createSlice({
  name: "sessao",
  // estado: "carregando" | "dentro" | "fora" | "erro"
  initialState: { estado: "carregando", nome: "", admin: false, naoLidas: 0 },
  reducers: {
    entrou: (_, { payload }) => ({ ...payload, estado: "dentro", naoLidas: 0 }),
    saiu: (state) => ({ ...state, estado: "fora" }),
    falhou: (state) => ({ ...state, estado: "erro" }),
    contouAvisos: (state, { payload }) => ({ ...state, naoLidas: payload }),
  },
});

const ocorrencias = createSlice({
  name: "ocorrencias",
  initialState: [],
  reducers: { registrou: (state, { payload }) => [...state, payload] },
});

export const { entrou, saiu, falhou, contouAvisos } = sessao.actions;
export const { registrou } = ocorrencias.actions;

export const criarStore = () =>
  configureStore({ reducer: { sessao: sessao.reducer, ocorrencias: ocorrencias.reducer } });
