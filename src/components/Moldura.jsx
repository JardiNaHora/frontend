import React, { useCallback, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router";
import MaisIcon from "@mui/icons-material/MoreHoriz";
import SairIcon from "@mui/icons-material/Logout";
import api from "../services/api";
import { esquecerRascunhos } from "../services/local";
import { fetchUnreadCount } from "../services/notifications";
import { simularHorario, useHorarioSimulado } from "../services/relogio";
import { contouAvisos, entrou, falhou, saiu } from "../store";
import { Erro } from "./Erro";
import { ADMINISTRACAO, endereco, OUTRAS, PRINCIPAIS } from "./telas";

const Item = ({ para, nome, Icone, naoLidas }) => (
  <NavLink to={para}>
    <Icone aria-hidden="true" />
    <span>{nome}</span>
    {naoLidas > 0 && (
      <b className="contador">
        {naoLidas > 9 ? "9+" : naoLidas}
        <span className="oculto"> {naoLidas === 1 ? "não lido" : "não lidos"}</span>
      </b>
    )}
  </NavLink>
);

const TELAS = [...PRINCIPAIS, ...OUTRAS, ...ADMINISTRACAO, { para: "/mais", nome: "Mais" }];
const DENTRO_DE_MAIS = [...OUTRAS, ...ADMINISTRACAO].map((tela) => tela.para);
// Sem o servidor, estas telas ainda ajudam: os horários ficam no próprio painel.
const SEM_SERVIDOR = ["/home", "/viagens"];
const ehAdministracao = (caminho) => ADMINISTRACAO.some((tela) => tela.para === caminho);

export const Moldura = ({ publica, demonstracao, children }) => {
  const dispatch = useDispatch();
  const { estado, admin, naoLidas: total, segurados } = useSelector((state) => state.sessao);
  const naoLidas = Math.max(0, total - segurados);
  const { pathname } = useLocation();
  const principal = useRef(null);
  const moldura = useRef(null);
  const simulado = useHorarioSimulado();
  const simuladoAntes = useRef(simulado);
  const anterior = useRef(pathname);

  const abrir = useCallback(
    () => api
      .get("/home/auth")
      .then(({ data }) => {
        if (!data.isAuthenticated) return dispatch(saiu());
        const papeis = (data.roles || []).map((papel) => papel.authority);
        return dispatch(entrou({ nome: data.username || "", admin: papeis.includes("ADMIN") }));
      })
      .catch((falha) => dispatch(falha.response?.status === 401 ? saiu() : falhou())),
    [dispatch]
  );
  useEffect(() => { if (!publica) abrir(); }, [abrir, publica]);

  useEffect(() => {
    const encerrar = () => dispatch(saiu());
    window.addEventListener("sessao-encerrada", encerrar);
    return () => window.removeEventListener("sessao-encerrada", encerrar);
  }, [dispatch]);

  useEffect(() => {
    if (estado !== "dentro") return undefined;
    const contar = () =>
      !document.hidden && fetchUnreadCount()
        .then((total) => dispatch(contouAvisos(Number(total) || 0)))
        .catch(() => {});
    contar();
    const relogio = setInterval(contar, 15000);
    return () => clearInterval(relogio);
  }, [dispatch, estado]);

  // Com letra ampliada, a barra de cima, o menu e a faixa crescem: o resto da tela usa a altura de verdade.
  useEffect(() => {
    const caixa = moldura.current;
    if (!caixa || !window.ResizeObserver) return undefined; // ao sair, a moldura já não está na tela
    const medir = () => {
      const faixa = caixa.querySelector(".faixa");
      caixa.style.setProperty("--faixa", `${faixa ? faixa.offsetHeight : 0}px`);
      const menu = caixa.querySelector("nav");
      // Sem entrar, não há menu: a barra de cima fica só no celular.
      const celular = menu ? getComputedStyle(menu).position === "fixed" : !window.matchMedia?.("(min-width: 960px)").matches;
      for (const [nome, elemento] of [["--menu", menu], ["--topo", caixa.querySelector("header")]]) {
        if (celular && elemento) caixa.style.setProperty(nome, `${elemento.offsetHeight}px`);
        else caixa.style.removeProperty(nome);
      }
    };
    const vigia = new ResizeObserver(medir);
    caixa.querySelectorAll("nav, header, .faixa").forEach((parte) => vigia.observe(parte));
    vigia.observe(caixa);
    medir();
    return () => vigia.disconnect();
  }, [simulado, estado]);
  // Ao trocar de tela, o título muda e o foco vai para o conteúdo novo.
  useEffect(() => {
    const tela = TELAS.find(({ para }) => para === pathname);
    document.title = tela ? `${tela.nome} | JardiNaHora` : "JardiNaHora";
    if (anterior.current !== pathname) {
      principal.current?.focus();
      window.scrollTo(0, 0);
    }
    anterior.current = pathname;
  }, [pathname]);

  // O botão usado some: o foco vai para o conteúdo, já com a outra hora.
  useEffect(() => {
    if (simuladoAntes.current === simulado) return;
    simuladoAntes.current = simulado;
    principal.current?.focus();
    window.scrollTo(0, 0);
  }, [simulado]);

  if (!publica && estado === "fora") return <Navigate to="/login" replace />;

  const pular = (evento) => {
    evento.preventDefault();
    principal.current.focus();
  };
  const conteudo = () => {
    if (publica) return children;
    if (estado === "carregando") return <p role="status">Abrindo…</p>;
    if (estado === "erro" && !SEM_SERVIDOR.includes(pathname))
      return <><h1>Esta tela não abriu</h1><Erro texto="O servidor não respondeu." repetir={abrir} /><p>Os <Link to="/viagens">horários</Link> continuam abrindo.</p></>;
    if (ehAdministracao(pathname) && !admin)
      return <p className="erro" role="alert">Só a administração abre esta tela.</p>;
    return <Outlet key={simulado ? "simulado" : "agora"} context={{ abrir }} />;
  };

  return (
    <div ref={moldura} className={publica ? "moldura publica" : "moldura"}>
      <a className="pular" href="#conteudo" onClick={pular}>Pular para o conteúdo</a>
      <header>
        <Link className="marca" to={publica ? "/demonstracao" : "/home"}>JardiNaHora</Link>
        {publica && <Link className="entrar" to="/login">Entrar no painel</Link>}
        {!publica && (
          <nav aria-label="Telas">
            {PRINCIPAIS.map((tela) => (
              <Item key={tela.para} {...tela} naoLidas={tela.para === "/notificacoes" ? naoLidas : 0} />
            ))}
            <div className="so-larga">
              {OUTRAS.map((tela) => <Item key={tela.para} {...tela} />)}
              {admin && <p id="administracao">Administração</p>}
              {admin && ADMINISTRACAO.map((tela) => <Item key={tela.para} {...tela} />)}
              {!demonstracao && <a href={endereco("/logout")} onClick={esquecerRascunhos}><SairIcon aria-hidden="true" /><span>Sair</span></a>}
            </div>
            <div className="so-estreita">
              {DENTRO_DE_MAIS.includes(pathname) ? (
                <Link to="/mais" className="active" aria-current="true"><MaisIcon aria-hidden="true" /><span>Mais</span></Link>
              ) : (
                <Item para="/mais" nome="Mais" Icone={MaisIcon} />
              )}
            </div>
          </nav>
        )}
      </header>
      <main id="conteudo" ref={principal} tabIndex={-1}>
        {demonstracao && simulado && (
          <div className="faixa simulada">
            <p role="status"><b>Horário simulado: terça, 11:50.</b> Dados fictícios.</p>
            <button type="button" onClick={() => simularHorario(false)}>Voltar para agora</button>
          </div>
        )}
        {demonstracao && !simulado && (
          <p className="faixa">
            Demonstração com dados fictícios. O que você digitar não sai do navegador.{" "}
            <a href="https://github.com/JardiNaHora">Ver o código</a>
          </p>
        )}
        {conteudo()}
      </main>
    </div>
  );
};
