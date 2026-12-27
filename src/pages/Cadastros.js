import React, { useState } from "react";
import api from "../services/api";

const PAPEIS = { DRIVER: "Motorista", ADMIN: "Administração" };

export const Cadastros = () => {
  const [email, setEmail] = useState("");
  const [pessoa, setPessoa] = useState(null);
  const [papel, setPapel] = useState("");
  const [feito, setFeito] = useState("");
  const [erro, setErro] = useState("");

  const limpar = () => { setPessoa(null); setPapel(""); setFeito(""); setErro(""); };
  const buscar = async (evento) => {
    evento.preventDefault();
    limpar();
    try {
      const { data } = await api.get(`/api/check-register/${encodeURIComponent(email)}`);
      if (!data) throw Object.assign(new Error(), { response: { status: 404 } });
      setPessoa(data.username || email);
    } catch (falha) {
      setErro(falha.response?.status === 404 ? "Nenhum cadastro com esse e-mail. Confira se ele está certo." : "Não foi possível buscar. Tente de novo.");
    }
  };
  const salvar = async (evento) => {
    evento.preventDefault();
    setErro("");
    try {
      await api.post(`/user/${encodeURIComponent(pessoa)}/${papel}`);
      setFeito(`${pessoa} agora também tem acesso de ${PAPEIS[papel]}.`);
    } catch {
      setErro("Não foi possível salvar. Tente de novo.");
    }
  };

  return (
    <>
      <h1>Cadastros</h1>
      <p>Encontre uma pessoa pelo e-mail para dar a ela mais um acesso. Os acessos que ela já tem continuam.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <p role="status" className={feito ? "certo" : "oculto"}>{feito}</p>
      <div className="dupla">
      <form onSubmit={buscar} className="cartao">
        <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {process.env.REACT_APP_DEMO === "true" && <small>Na demonstração, experimente rita@exemplo.test.</small>}
        <button className="principal">Buscar cadastro</button>
      </form>
      {pessoa && (
        <form onSubmit={salvar} className="cartao achado">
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
