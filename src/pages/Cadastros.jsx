import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Erro } from "../components/Erro";
import { Resultado } from "../components/Resultado";
import api from "../services/api";
import { useGravacao } from "../services/gravacao";

const PAPEIS = { DRIVER: "Motorista", ADMIN: "Administração" };
const semAdministracao = (falha) => falha.response?.status === 409;

export const Cadastros = () => {
  const eu = useSelector((state) => state.sessao.nome);
  const [email, setEmail] = useState("");
  const [pessoa, setPessoa] = useState(null);
  const [papel, setPapel] = useState("");
  const [confirmar, setConfirmar] = useState(null);
  const [erro, setErro] = useState(null);
  const gravacao = useGravacao();
  const { titulo, gravando, feito, setFeito, setFalha, gravar, repetivel } = gravacao;

  const buscar = async () => {
    try {
      const { data } = await api.get(`/api/check-register/${encodeURIComponent(email)}`);
      if (!data) throw Object.assign(new Error(), { response: { status: 404 } });
      setPessoa({ email: data.username || email, papeis: (data.roles || []).map((r) => r.name) });
      setErro(null);
    } catch (falha) {
      setErro(falha.response?.status === 404 ? "ninguem" : "busca");
    }
  };
  const enviarBusca = (evento) => {
    evento.preventDefault();
    if (gravando.current) return; // a resposta que falta é desta pessoa
    setPessoa(null); setPapel(""); setFeito(null); setFalha(null); setErro(null); setConfirmar(null);
    buscar();
  };

  const trocar = async (metodo, qual) => {
    await api[metodo](`/user/${encodeURIComponent(pessoa.email)}/${qual}`);
    setPessoa((atual) => atual?.email !== pessoa.email ? atual : { ...atual, papeis: metodo === "post" ? [...new Set([...atual.papeis, qual])] : atual.papeis.filter((p) => p !== qual) });
  };
  const deu = (qual) => ({ texto: `${pessoa.email} agora também tem acesso de ${PAPEIS[qual]}.`, desfazer: () => trocar("delete", qual) });
  const dar = () =>
    gravar(async () => {
      await trocar("post", papel);
      setPapel("");
      return deu(papel);
    }, { texto: "Não foi possível salvar. Tente de novo." });
  const retirar = (qual) => {
    setConfirmar(null);
    const repetir = () => gravar(async () => {
      await trocar("delete", qual);
      return { texto: `${pessoa.email} não tem mais acesso de ${PAPEIS[qual]}. Já está valendo.`, desfazer: () => trocar("post", qual) };
    }, (falha) => (semAdministracao(falha)
      ? { texto: "Esta é a última pessoa com acesso de Administração. Dê esse acesso a outra pessoa antes.", fim: true }
      : { texto: "Não foi possível retirar o acesso.", repetir }));
    return repetir();
  };
  const desfazer = () => {
    const { desfazer: acao } = feito;
    return repetivel(async () => { await acao(); return { texto: "Os acessos voltaram a ser como eram." }; }, "Não foi possível desfazer.");
  };

  const tem = Object.keys(PAPEIS).filter((p) => pessoa?.papeis.includes(p));
  const faltam = Object.keys(PAPEIS).filter((p) => !tem.includes(p));
  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>Cadastros</h1>
      <p>Encontre uma pessoa pelo e-mail para dar ou retirar acessos.</p>
      {erro === "ninguem" && <Erro texto="Nenhum cadastro com esse e-mail. Confira se ele está certo." />}
      {erro === "busca" && <Erro texto="Não foi possível buscar. Tente de novo." repetir={buscar} formulario="buscar" />}
      <Resultado gravacao={gravacao} desfazer={desfazer} repetir={dar} formulario="acesso" />
      <div className="dupla">
      <form id="buscar" onSubmit={enviarBusca} className="cartao">
        <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {import.meta.env.REACT_APP_DEMO === "true" && <small>Na demonstração, experimente rita@exemplo.test.</small>}
        <button className="principal">Buscar cadastro</button>
      </form>
      {pessoa && (
        <div className="cartao achado">
          <h2>{pessoa.email}</h2>
          {!tem.length && <p>Só consulta: não tem outros acessos.</p>}
          {tem.length > 0 && (
            <ul className="acessos" aria-label="Acessos que a pessoa tem">
              {tem.map((p) => (
                <li key={p}>
                  <b>{PAPEIS[p]}</b>
                  <button type="button" onClick={() => (pessoa.email === eu ? setConfirmar(p) : retirar(p))}>Retirar <span className="oculto">acesso de {PAPEIS[p]}</span></button>
                </li>
              ))}
            </ul>
          )}
          {confirmar && (
            <div className="confirmar" role="alertdialog" aria-labelledby="pergunta">
              <p id="pergunta"><b>Retirar o seu próprio acesso?</b> {confirmar === "ADMIN" ? "Você sai do painel e não consegue desfazer." : "Você sai do painel e precisa entrar de novo."}</p>
              <div className="acoes">
                <button type="button" autoFocus onClick={() => { setConfirmar(null); titulo.current.focus(); }}>Manter o acesso</button>
                <button type="button" onClick={() => retirar(confirmar)}>Retirar o meu acesso</button>
              </div>
            </div>
          )}
          {faltam.length > 0 && (
            <form id="acesso" onSubmit={(evento) => { evento.preventDefault(); dar(); }}>
              <div className="campo"><label htmlFor="papel">Dar acesso de</label>
                <select id="papel" required value={papel} onChange={(e) => setPapel(e.target.value)}>
                  <option value="" disabled>Escolha</option>
                  {faltam.map((p) => <option key={p} value={p}>{PAPEIS[p]}</option>)}
                </select>
              </div>
              <small>Os acessos que ela já tem continuam.</small>
              <button className="principal">Dar acesso</button>
            </form>
          )}
        </div>
      )}
      </div>
    </>
  );
};
