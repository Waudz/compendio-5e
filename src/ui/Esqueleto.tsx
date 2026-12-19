/** Esqueleto de carregamento, no lugar e no formato do conteúdo que vem. Nunca gira para sempre: depois de um tempo avisa e oferece
 *  tentar de novo. */
import { useEffect, useState } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import './ui.css';

export type FormaDoEsqueleto = 'pagina' | 'cartoes' | 'grade' | 'linhas' | 'ficha' | 'diario' | 'locais' | 'pessoas';
const DEMORA = 20_000;

export function Esqueleto({ texto = 'Carregando…', forma = 'pagina', n = 3, onTentar }: { texto?: string; forma?: FormaDoEsqueleto; n?: number; onTentar?: () => void }) {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setDemorou(true), DEMORA); return () => window.clearTimeout(t); }, []);
  if (demorou) return <div className="estado-consulta" role="alert"><TriangleAlert size={22} aria-hidden="true"/><p>Está demorando mais que o normal. Confira a conexão.</p>
    <button type="button" className="btn-secondary" onClick={onTentar ?? (() => window.location.reload())}><RotateCw size={15} aria-hidden="true"/> Tentar de novo</button></div>;
  const barra = (largura: string, classe = '') => <span className={'esq-barra ' + classe} style={{ width: largura }}/>;
  return <div className={'esq esq-' + forma} role="status" aria-busy="true">
    <span className="sr-only">{texto}</span>
    {forma === 'ficha' && <div className="esq-ficha" aria-hidden="true">
      <div className="esq-topo esq-ficha-topo"><span className="esq-imagem"/><span className="esq-textos">{barra('35%', 'alta')}{barra('55%')}{barra('18%')}</span></div>
      <div className="esq-ficha-stats">{Array.from({ length: 6 }, (_, i) => <span key={i} className="esq-caixa"/>)}</div>
      <span className="esq-caixa esq-ficha-vitais"/>
      <div className="esq-ficha-abas">{Array.from({ length: 5 }, (_, i) => <span key={i} className="esq-barra"/>)}</div>
      <div className="esq-ficha-stats">{Array.from({ length: 6 }, (_, i) => <span key={i} className="esq-caixa esq-ficha-attr"/>)}</div>
    </div>}
    {forma === 'pagina' && <div className="esq-textos" aria-hidden="true">{barra('45%', 'alta')}{barra('30%')}</div>}
    {forma === 'pagina' && <div className="esq-bloco" aria-hidden="true">{barra('100%')}{barra('92%')}{barra('70%')}</div>}
    {forma === 'cartoes' && Array.from({ length: n }, (_, i) => <div className="esq-topo esq-cartao" aria-hidden="true" key={i}><span className="esq-imagem"/><span className="esq-textos">{barra('55%', 'alta')}{barra('35%')}</span></div>)}
    {forma === 'grade' && <div className="esq-grade-itens" aria-hidden="true">{Array.from({ length: n }, (_, i) => <div className="esq-cartao esq-cartao-vertical" key={i}><span className="esq-imagem esq-imagem-larga"/><span className="esq-textos">{barra('70%', 'alta')}{barra('45%')}</span></div>)}</div>}
    {forma === 'diario' && <div className="home-diario-card esq-diario-cartao" aria-hidden="true">{barra('34%')}{barra('70%', 'alta')}{barra('22%')}<span className="esq-textos esq-diario-texto">{barra('100%')}{barra('96%')}{barra('88%')}{barra('60%')}</span>{barra('28%')}</div>}
    {forma === 'locais' && <div className="home-locais-lista esq-locais-grade" data-n={n} aria-hidden="true">{Array.from({ length: n }, (_, i) => <div className="home-local esq-local" key={i}><span className="home-local-foto esq-imagem esq-foto"/><span className="home-local-texto">{barra('65%')}{barra('40%')}</span></div>)}</div>}
    {forma === 'pessoas' && <div className="esq-pessoas-grade" aria-hidden="true">{Array.from({ length: n }, (_, i) => <div className="esq-topo esq-pessoa" key={i}><span className="esq-imagem esq-avatar"/><span className="esq-textos">{barra('40%', 'alta')}{barra('78%')}</span></div>)}</div>}
    {forma === 'linhas' && <div className="esq-bloco" aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} className="esq-barra" style={{ width: `${90 - (i % 3) * 18}%` }}/>)}</div>}
  </div>;
}

/** Carregamento de entrada: a barra do app já no lugar, com a página por baixo. */
export function EsqueletoDoApp({ texto }: { texto: string }) {
  return <div className="esq-app"><div className="esq-app-barra" aria-hidden="true"><span className="esq-imagem esq-app-logo"/><span className="esq-barra esq-app-campanha"/><span className="esq-app-abas">{Array.from({ length: 5 }, (_, i) => <span key={i} className="esq-barra"/>)}</span></div>
    <div className="content"><Esqueleto texto={texto} forma="pagina"/></div></div>;
}
