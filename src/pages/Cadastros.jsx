import React, { useState } from "react";
import { Erro } from "../components/Erro";
import api from "../services/api";

const PAPEIS = { DRIVER: "Motorista", ADMIN: "Administração" };

export const Cadastros = () => {
  const [email, setEmail] = useState("");
  const [pessoa, setPessoa] = useState(null);
  const [papel, setPapel] = useState("");
  const [feito, setFeito] = useState("");
  const [erro, setErro] = useState(null);

  const limpar = () => { setPessoa(null); setPapel(""); setFeito(""); setErro(null); };
  const buscar = async () => {
    try {
      const { data } = await api.get(`/api/check-register/${encodeURIComponent(email)}`);
      if (!data) throw Object.assign(new Error(), { response: { status: 404 } });
      setPessoa(data.username || email);
      setErro(null);
    } catch (falha) {
      setErro(falha.response?.status === 404 ? "ninguem" : "busca");
    }
  };
  const salvar = async () => {
    try {
      await api.post(`/user/${encodeURIComponent(pessoa)}/${papel}`);
      setFeito(`${pessoa} agora também tem acesso de ${PAPEIS[papel]}.`);
      setErro(null);
    } catch {
      setErro("salvar");
    }
  };
  const enviarBusca = (evento) => { evento.preventDefault(); limpar(); buscar(); };
  const enviarAcesso = (evento) => { evento.preventDefault(); setErro(null); salvar(); };

  return (
    <>
      <h1>Cadastros</h1>
      <p>Encontre uma pessoa pelo e-mail para dar a ela mais um acesso. Os acessos que ela já tem continuam.</p>
      {erro === "ninguem" && <Erro texto="Nenhum cadastro com esse e-mail. Confira se ele está certo." />}
      {erro === "busca" && <Erro texto="Não foi possível buscar. Tente de novo." repetir={buscar} formulario="buscar" />}
      {erro === "salvar" && <Erro texto="Não foi possível salvar. Tente de novo." repetir={salvar} formulario="acesso" />}
      <p role="status" className={feito ? "certo" : "oculto"}>{feito}</p>
      <div className="dupla">
      <form id="buscar" onSubmit={enviarBusca} className="cartao">
        <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {import.meta.env.REACT_APP_DEMO === "true" && <small>Na demonstração, experimente rita@exemplo.test.</small>}
        <button className="principal">Buscar cadastro</button>
      </form>
      {pessoa && (
        <form id="acesso" onSubmit={enviarAcesso} className="cartao achado">
          <h2>{pessoa}</h2>
          <div className="campo"><label htmlFor="papel">Dar acesso de</label>
            <select id="papel" required value={papel} onChange={(e) => setPapel(e.target.value)}>
              <option value="" disabled>Escolha</option>
              {Object.entries(PAPEIS).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </div>
          <button className="principal">Dar acesso</button>
        </form>
      )}
      </div>
    </>
  );
};
