// O painel inteiro com dados fictícios: sem login, sem servidor e sem gravar nada.
import { HashRouter } from "react-router-dom";
import api from "./services/api";
import { respostasFicticias } from "./services/ficticio";
import { iniciar } from "./iniciar";

api.defaults.adapter = respostasFicticias();
iniciar(HashRouter, true);
