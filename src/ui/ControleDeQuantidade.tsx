/** Quantidade de um item direto no cartão: − valor +. Cliques seguidos viram uma gravação só (uma linha no histórico) e o ajuste
 *  é enviado como diferença, para não desfazer um uso feito no intervalo. Reduzir a zero só digitando 0, e com confirmação (com `min` 0, o zero é só uma quantidade). */
import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import './controle-quantidade.css';

export function ControleDeQuantidade({ valor, min = 1, max, rotulo, onAjustar, onZerar, atraso = 600 }: {
  valor: number; min?: number; max: number; /** Nome do item, para os leitores de tela. */ rotulo: string;
  onAjustar: (diferenca: number) => void; onZerar?: () => void; atraso?: number;
}) {
  const [pendente, setPendente] = useState(0), [texto, setTexto] = useState<string | null>(null);
  const aguardando = useRef(0), relogio = useRef<number>(), ajustar = useRef(onAjustar);
  ajustar.current = onAjustar;
  const enviar = useRef(() => {
    window.clearTimeout(relogio.current);
    const d = aguardando.current; aguardando.current = 0; setPendente(0);
    if (d) ajustar.current(d);
  }).current;
  useEffect(() => enviar, [enviar]);   // saiu da tela com um ajuste em espera: grava
  // qualquer toque fora grava antes: outra ação (descartar, usar) nunca corre na frente do ajuste em espera
  const caixa = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!pendente) return;
    const fora = (e: Event) => { if (!caixa.current?.contains(e.target as Node)) enviar(); };
    document.addEventListener('pointerdown', fora, true);
    return () => document.removeEventListener('pointerdown', fora, true);
  }, [pendente, enviar]);
  const atual = valor + pendente;
  const somar = (d: number, ja = false) => {
    aguardando.current += d; setPendente(aguardando.current);
    window.clearTimeout(relogio.current);
    if (ja) enviar(); else relogio.current = window.setTimeout(enviar, atraso);
  };
  const confirmarTexto = () => {
    if (texto === null) return;
    const n = Number(texto.trim()); setTexto(null);
    if (!texto.trim() || !Number.isInteger(n) || n < 0) return;
    if (n === 0 && min > 0) { if (onZerar) { enviar(); onZerar(); } return; }
    const alvo = Math.min(max, Math.max(min, n));
    if (alvo !== atual) somar(alvo - atual, true);
  };
  return <span ref={caixa} className="qtd-controle" role="group" aria-label={`Quantidade de ${rotulo}`} onClick={e => e.stopPropagation()}>
    <button type="button" aria-label={`Diminuir ${rotulo}`} disabled={atual <= min} onClick={() => somar(-1)}><Minus size={12} aria-hidden="true"/></button>
    <input type="number" inputMode="numeric" min={min} max={max} aria-label={`Quantidade: ${rotulo}`} value={texto ?? String(atual)}
      onFocus={e => e.target.select()} onChange={e => setTexto(e.target.value)} onBlur={confirmarTexto}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setTexto(null); }}/>
    <button type="button" aria-label={`Aumentar ${rotulo}`} disabled={atual >= max} onClick={() => somar(1)}><Plus size={12} aria-hidden="true"/></button>
  </span>;
}
