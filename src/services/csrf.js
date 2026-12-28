import axios from "axios";
import api from "./api";

// A API exige que toda escrita devolva o valor do cookie XSRF-TOKEN neste cabeçalho.
const addToken = (config) => {
  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith("XSRF-TOKEN="));
  if (cookie && config.withCredentials) {
    config.headers.set(
      "X-XSRF-TOKEN",
      decodeURIComponent(cookie.slice("XSRF-TOKEN=".length))
    );
  }
  return config;
};

axios.interceptors.request.use(addToken);
api.interceptors.request.use(addToken);
