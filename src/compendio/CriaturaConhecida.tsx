/** A consulta de criatura do jogador: a mesma moldura da ficha (cabeçalho e abas), só com o conhecimento liberado.
 *  Sem indicadores de combate, abas vazias nem espaços reservados para o que está oculto. */
import { useMemo, useState, type ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';
import { rotuloAtributo } from '../criador/rotulos';
import { MolduraAtributo } from '../dnd/elementos';
import { modificadorDe } from '../catalogue/sistemas/dnd5e-2014/formatar';
import { CabecalhoFicha, TAMANHO_RETRATO_FICHA } from '../ficha/CabecalhoFicha';
import { RetratoQuadrado } from '../RetratoCombate';
import type { Conhecimento } from './conhecimento';
import { criaturaConhecida } from './conhecimentoDaCriatura';
import { ImagemRegistro } from './VisaoRegistro';
import '../ficha/ficha.css';
import './conhecimento.css';

const ORDEM = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;

export function CriaturaConhecida({ entry, identidade, memoria }: { entry: Conhecimento; /** Descrição do mestre, campos e vínculos liberados. */ identidade?: ReactNode; memoria: string }) {
  const c = useMemo(() => criaturaConhecida(entry), [entry]);
  const abas: [string, string][] = [
    ...(identidade || c.textos.length ? [['identidade', 'Identidade'] as [string, string]] : []),
    ...(c.atributos || c.caracteristicas.length ? [['caracteristicas', 'Características'] as [string, string]] : []),
    ...(c.habilidades.length ? [['habilidades', 'Habilidades'] as [string, string]] : []),
  ];
  const chave = `compendio5e:criatura-conhecida:${memoria}`;
  const [escolhida, setAba] = useState(() => { try { return sessionStorage.getItem(chave) ?? ''; } catch { return ''; } });
  const aba = abas.some(([a]) => a === escolhida) ? escolhida : abas[0]?.[0];
  const trocar = (a: string) => { setAba(a); try { sessionStorage.setItem(chave, a); } catch { /* só não lembra */ } };
  const linha = [[c.tipo, c.tamanho?.toLocaleLowerCase('pt-BR')].filter(Boolean).join(' '), c.tendencia?.toLocaleLowerCase('pt-BR')].filter(Boolean).join(', ');
  return <div className="content ficha auth wide ficha-jogo ficha-criatura sistema-dnd criatura-conhecida"><div className="ficha-largura">
    <section className="ficha-cabecalho" aria-label="Resumo da criatura">
      <CabecalhoFicha nome={entry.title}
        retrato={<span className="ficha-retrato">{entry.imagePath || entry.imageDefinitionId
          ? <ImagemRegistro entry={entry} tamanho={TAMANHO_RETRATO_FICHA} ampliar/> : <RetratoQuadrado icone={HelpCircle} tamanho={TAMANHO_RETRATO_FICHA}/>}</span>}
        linhas={linha ? <p className="ficha-linha-origem">{linha}</p> : null}/>
    </section>
    {abas.length > 1 && <nav className="ficha-subnav" aria-label="Seções da ficha">{abas.map(([a, rotulo]) => <button key={a} type="button" className={aba === a ? 'active' : ''} aria-current={aba === a ? 'true' : undefined} onClick={() => trocar(a)}>{rotulo}</button>)}</nav>}
    {aba && <div className="ficha-conteudo" role="region" aria-label={`Detalhes de ${entry.title}`}><div className="ficha-pilha">
      {aba === 'identidade' && <>{c.textos.length > 0 && <div className="enciclopedia">{c.textos.map(s => <section key={s.k} aria-label={s.l}><h2>{s.l}</h2><p className="ficha-texto">{s.v}</p></section>)}</div>}{identidade}</>}
      {aba === 'caracteristicas' && <>
        {c.atributos && <section className="ficha-bloco ficha-bloco-aberto" aria-label="Atributos"><h2>Atributos</h2>
          <div className="ficha-atributos">{ORDEM.map(a => <MolduraAtributo key={a} nome={rotuloAtributo(a)} valor={c.atributos![a]} modificador={modificadorDe(c.atributos![a])}/>)}</div></section>}
        {c.caracteristicas.length > 0 && <section className="ficha-bloco" aria-label="Defesas, sentidos e idiomas"><h2>Defesas, sentidos e idiomas</h2>
          <dl className="ficha-dados">{c.caracteristicas.map(s => <div key={s.k} className="ficha-par"><dt>{s.l}</dt><dd>{s.v}</dd></div>)}</dl></section>}
      </>}
      {aba === 'habilidades' && <section className="ficha-bloco" aria-label="Habilidades conhecidas"><h2>Habilidades</h2>
        <ul className="criatura-capacidades">{c.habilidades.map(h => <li key={h.k}><strong>{h.l}</strong>{h.v && <p className="ficha-texto">{h.v}</p>}</li>)}</ul></section>}
    </div></div>}
  </div></div>;
}
