import React, { useEffect, useRef, useState } from "react";

// Celular: painel que sobe sobre o mapa, puxado ou pelo botão. Computador: lista comum, ao lado do mapa.
export const Folha = ({ titulo, aoAbrir, children }) => {
  const caixa = useRef(null);
  const puxada = useRef(null);
  const [aberta, setAberta] = useState(false);
  const mudar = (abre) => { setAberta(abre); aoAbrir(abre); };

  useEffect(() => {
    if (!window.ResizeObserver) return undefined;
    // Aberto, o painel para logo abaixo de onde o ônibus está.
    const saidas = document.getElementById("saidas");
    const painel = caixa.current;
    const vigia = new ResizeObserver(() => {
      painel.parentElement.style.setProperty("--puxador", `${painel.querySelector(".puxador").offsetHeight || 56}px`);
      const aoLado = saidas.getBoundingClientRect().right <= painel.getBoundingClientRect().left + 1;
      painel.style.setProperty("--ate", `${aoLado ? 24 : saidas.offsetTop - 5}px`);
    });
    vigia.observe(saidas.parentElement);
    vigia.observe(painel.parentElement);
    vigia.observe(painel.querySelector(".puxador"));
    return () => vigia.disconnect();
  }, []);

  const fechada = () => caixa.current.offsetHeight - caixa.current.querySelector(".puxador").offsetHeight;
  const segurar = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    puxada.current = { y: e.clientY, base: aberta ? 0 : fechada(), em: null };
  };
  const puxar = (e) => {
    const p = puxada.current;
    if (!p || p.soltou || (p.em === null && Math.abs(e.clientY - p.y) < 6)) return;
    p.em = Math.min(fechada(), Math.max(0, p.base + e.clientY - p.y));
    caixa.current.classList.add("puxando");
    caixa.current.style.transform = `translateY(${p.em}px)`;
  };
  const soltar = () => {
    const p = puxada.current;
    if (!p || p.em === null) return;
    p.soltou = true;
    caixa.current.classList.remove("puxando");
    caixa.current.style.transform = "";
    const andou = p.em - p.base;
    if (Math.abs(andou) > 40) mudar(andou < 0);
  };
  // O clique que o navegador manda depois de puxar não conta.
  const clicar = (e) => {
    const puxou = puxada.current?.soltou && e.detail > 0;
    puxada.current = null;
    if (!puxou) mudar(!aberta);
  };

  return (
    <section ref={caixa} className={aberta ? "folha aberta" : "folha"} aria-labelledby="titulo-folha" onKeyDown={(e) => e.key === "Escape" && aberta && mudar(false)}>
      <h2 id="titulo-folha">
        <span className="folha-larga">{titulo}</span>
        <button type="button" className="puxador" aria-expanded={aberta} aria-controls="viagens-do-dia" onClick={clicar} onPointerDown={segurar} onPointerMove={puxar} onPointerUp={soltar} onPointerCancel={soltar}>
          {titulo}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>
        </button>
      </h2>
      <div id="viagens-do-dia" className="folha-lista" tabIndex={aberta ? 0 : undefined} role="group" aria-labelledby="titulo-folha">{children}</div>
    </section>
  );
};
