import React, { useState } from "react";
import api from "../services/api";

const VAZIO = { name: "", type: "", plate: "", passengers: "" };

export const Veiculo = () => {
  const [dados, setDados] = useState(VAZIO);
  const [feito, setFeito] = useState("");
  const [erro, setErro] = useState("");
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, onChange: (e) => setDados({ ...dados, [nome]: e.target.value }) });

  const enviar = async (evento) => {
    evento.preventDefault();
    setFeito("");
    setErro("");
    try {
      await api.post("/vehicle", { ...dados, passengers: Number(dados.passengers) });
      setFeito(`${dados.name} foi registrado.`);
      setDados(VAZIO);
    } catch {
      setErro("Não foi possível registrar o veículo. Os dados continuam aqui; tente de novo.");
    }
  };

  return (
    <>
      <h1>Registrar veículo</h1>
      <p role="status" className={feito ? "certo" : "oculto"}>{feito}</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <form onSubmit={enviar} className="cartao">
        <div className="campos">
          <div className="campo"><label htmlFor="name">Nome</label><input type="text" {...campo("name")} /></div>
          <div className="campo"><label htmlFor="type">Tipo, como ônibus ou micro-ônibus</label><input type="text" {...campo("type")} /></div>
          <div className="campo"><label htmlFor="plate">Placa</label><input type="text" autoCapitalize="characters" {...campo("plate")} /></div>
          <div className="campo"><label htmlFor="passengers">Lugares, de 30 a 40</label><input type="number" min="30" max="40" {...campo("passengers")} /></div>
        </div>
        <button className="principal">Registrar veículo</button>
      </form>
    </>
  );
};
