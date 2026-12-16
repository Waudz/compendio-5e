/** Apresentação compartilhada das cartas do Compêndio: a mesma composição na janela de consulta e na página completa. */
import { Fragment, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CabecalhoFicha, CartaEmbutidaContext } from '../ficha/CabecalhoFicha';
import { ArrowLeft, ArrowRight, Maximize2, Users, X } from 'lucide-react';
import { useNaCarta } from './ConsultaCarta';
import './carta.css';

export type Fato = { k: string; rotulo: string; valor: ReactNode };

export function FatosCarta({ fatos }: { fatos: Fato[] }) {
  return fatos.length ? <dl className="carta-fatos">{fatos.map(f => <Fragment key={f.k}><div><dt>{f.rotulo}</dt><dd>{f.valor}</dd></div></Fragment>)}</dl> : null;
}

export function Carta({ topo, imagem, formato = 'retrato', nome, alcunha, linha, acoes, rotulo, children }: {
  trilha: string;
  /** Controles extras do cabeçalho (ex.: seletor Mestre/Jogador). */
  topo?: ReactNode;
  imagem?: ReactNode;
  /** `panorama` para locais; `simbolo` para organizações. */
  formato?: 'retrato' | 'panorama' | 'simbolo';
  nome: string; alcunha?: string | null; linha?: ReactNode; acoes?: ReactNode; rotulo?: string; children?: ReactNode;
}) {
  const janela = useNaCarta(), encaixe = useContext(CartaEmbutidaContext);
  // dentro de uma ficha o cabeçalho já mostra retrato e nome: só o conteúdo fica na aba, e as ações sobem para o canto do cabeçalho
  if (encaixe !== undefined) return <article className="carta carta-na-ficha" aria-label={rotulo ?? `Detalhes de ${nome}`}>
    {topo && <header className="carta-topo">{topo}</header>}
    {acoes && (encaixe ? createPortal(<div className="carta-acoes">{acoes}</div>, encaixe) : null)}
    {children && <div className="carta-corpo">{children}</div>}
  </article>;
  return <article className="carta" aria-label={rotulo ?? `Detalhes de ${nome}`}>
    {/* sem janela nem controle próprio não há o que mostrar: o nome já está logo abaixo e no título da tela */}
    {(janela || topo) && <header className="carta-topo">
      {janela?.voltar && <button type="button" className="carta-icone" aria-label="Voltar à carta anterior" title="Voltar" onClick={janela.voltar}><ArrowLeft size={15} aria-hidden="true"/></button>}

      {janela?.avancar && <button type="button" className="carta-icone" aria-label="Avançar à carta seguinte" title="Avançar" onClick={janela.avancar}><ArrowRight size={15} aria-hidden="true"/></button>}
      <span className="carta-trilha"/>
      {topo}
      {janela && <>
        <button type="button" className="carta-icone" aria-label="Expandir para página completa" title="Expandir" onClick={janela.expandir}><Maximize2 size={14} aria-hidden="true"/></button>
        <button type="button" className="carta-icone" aria-label="Fechar consulta" title="Fechar" onClick={janela.fechar}><X size={16} aria-hidden="true"/></button>
      </>}
    </header>}
    {/* o mesmo cabeçalho das fichas: retrato à esquerda, identificação ao lado e as ações à direita */}
    <div className="carta-cabecalho">
      <CabecalhoFicha nome={nome}
        retrato={imagem ? <div className="carta-imagem" data-formato={formato}>{imagem}</div> : null}
        linhas={<>{alcunha && <p className="carta-alcunha">{alcunha}</p>}{linha && <p className="carta-linha">{linha}</p>}</>}
        acoes={acoes ? <div className="carta-acoes">{acoes}</div> : undefined}/>
    </div>
    {children && <div className="carta-corpo">{children}</div>}
  </article>;
}

/** Explica o selo de companheiro na página do personagem ou NPC (o mesmo ícone do cartão). */
export function NotaDeCompanheiro() {
  return <p className="cd-nota-companheiro"><span className="cd-selo" role="img" aria-label="Companheiro" title="Companheiro"><Users size={14} aria-hidden="true"/></span>Companheiro do grupo: acompanha os aventureiros, mas é controlado pelo mestre.</p>;
}
