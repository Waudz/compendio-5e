// Instruções simples para instalar o Compêndio no celular ou no computador.
import { useEffect, useState } from "react";
import { aoMudarInstalacao, instalacaoDisponivel, instalado } from "./pwa";

export function InstalarAplicativo() {
  const [, atualizar] = useState(0);
  useEffect(() => aoMudarInstalacao(() => atualizar(n => n + 1)), []);
  const pedido = instalacaoDisponivel();
  if (instalado()) return <section><h2>Aplicativo instalado</h2><p>Você já está usando o Compêndio instalado neste aparelho.</p></section>;
  return <section aria-label="Instalar o aplicativo"><h2>Instalar no celular ou no computador</h2>
    {pedido && <p><button type="button" className="btn-primary" onClick={() => { void pedido.prompt(); }}>Instalar o Compêndio</button></p>}
    <ul>
      <li><strong>Android (Chrome):</strong> menu ⋮ → <em>Instalar aplicativo</em> (ou <em>Adicionar à tela inicial</em>).</li>
      <li><strong>iPhone e iPad (Safari):</strong> botão Compartilhar → <em>Adicionar à Tela de Início</em>.</li>
      <li><strong>Computador (Chrome ou Edge):</strong> ícone de instalar na barra de endereço.</li>
    </ul>
    <p>Depois de instalado, o Compêndio abre em tela cheia e mantém o seu login. É preciso estar conectado à internet para usar a campanha.</p>
  </section>;
}
