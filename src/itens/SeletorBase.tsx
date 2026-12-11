/** Escolha única da base mundana de um item genérico (+1, +2, +3 e similares), com imagem e números de cada opção. */
import { useMemo, useState } from 'react';
import { LayoutGrid, List, Shield, Sword } from 'lucide-react';
import { consultar, indexar } from '../catalogue/nucleo/busca';
import { categoriaItens } from '../catalogue/sistemas/dnd5e-2014/categorias';
import { LinhaDeInventario } from './CartaoDoExemplar';
import { raridadeRotulo } from '../catalogue/srd-2014-items';
import { Modal } from '../ui/Modal';
import './entrega.css';
import { srdItem } from '../catalogue/srd-2014-items';
import { rotuloPropriedadeDaArma } from '../ficha/regrasFicha';
import { basesEscolhiveis } from './identificacao';
import { efeitoDoExemplar } from './exemplar';
import { ImagemDoExemplar } from './ImagemDoExemplar';

export function tituloDaEscolha(itemId: string): string {
  const bases = basesEscolhiveis(itemId);
  if (bases.every(b => b.arma)) return 'Escolher arma base';
  if (bases.every(b => b.armadura)) return 'Escolher armadura base';
  return /^ammunition/.test(itemId) ? 'Escolher munição base' : 'Escolher base';
}

const FILTROS_DA_BASE = ['arma-tipo', 'dano-tipo', 'arma-propriedade', 'armadura-tipo'];
const ORDENS = ['nome', 'dano-desc', 'ca-desc', 'peso-asc', 'valor-asc'];
const CHAVE = 'compendio:seletor-base:v1';
const preferencias = (): { vista?: 'lista' | 'grade'; ordem?: string } => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}'); } catch { return {}; } };

/** O mesmo mecanismo de pesquisa, filtros, ordenação e cartões do catálogo, só com as bases compatíveis com o item. */
export function JanelaDeBase({ itemId, valor, onEscolher, onFechar }: { itemId: string; valor?: string; onEscolher: (base: string) => void; onFechar: () => void }) {
  const [texto, setTexto] = useState(''), [filtros, setFiltros] = useState<Record<string, string>>({});
  const [vista, setVista] = useState(preferencias().vista ?? 'lista'), [ordem, setOrdem] = useState(preferencias().ordem ?? 'nome');
  const guardar = (p: { vista?: 'lista' | 'grade'; ordem?: string }) => { try { localStorage.setItem(CHAVE, JSON.stringify({ vista, ordem, ...p })); } catch { /* sem armazenamento */ } };
  const bases = basesEscolhiveis(itemId), indice = useMemo(() => indexar(categoriaItens, basesEscolhiveis(itemId)), [itemId]);
  // só entram filtros e ordenações que distinguem alguma coisa entre as bases deste item
  const campos = categoriaItens.filtros.flatMap(f => f.tipo === 'selecao' && FILTROS_DA_BASE.includes(f.id)
    ? [{ ...f, opcoes: f.opcoes.filter(o => bases.some(x => [f.extrair(x)].flat().includes(o.valor))) }].filter(c => c.opcoes.length > 1) : []);
  const ordens = categoriaItens.ordenacoes.filter(o => ORDENS.includes(o.id) && (o.id !== 'dano-desc' || bases.some(x => x.arma)) && (o.id !== 'ca-desc' || bases.some(x => x.armadura)));
  const achados = consultar(indice, { texto, filtros, ordenar: ordem });
  return <Modal titulo={tituloDaEscolha(itemId)} onFechar={onFechar} largura={600} sistema="sistema-dnd">
    <div className="base-cabecalho">
      <p className="muted">{srdItem(itemId)?.nome}</p>
      <div className="base-busca">
        <input type="search" aria-label="Pesquisar equipamento base" placeholder="Pesquisar" value={texto} onChange={e => setTexto(e.target.value)}/>
        <button type="button" className="btn-secondary" aria-label={vista === 'lista' ? 'Ver em grade' : 'Ver em lista'} onClick={() => { const v = vista === 'lista' ? 'grade' : 'lista'; setVista(v); guardar({ vista: v }); }}>{vista === 'lista' ? <LayoutGrid size={14} aria-hidden="true"/> : <List size={14} aria-hidden="true"/>}</button>
      </div>
      <div className="base-filtros">
        {campos.map(f => <select key={f.id} aria-label={f.rotulo} value={filtros[f.id] ?? ''} onChange={e => setFiltros(v => ({ ...v, [f.id]: e.target.value }))}>
          <option value="">{f.rotulo}</option>{f.opcoes.map(o => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>)}
        <select aria-label="Ordenar" value={ordem} onChange={e => { setOrdem(e.target.value); guardar({ ordem: e.target.value }); }}>{ordens.map(o => <option key={o.id} value={o.id}>{o.rotulo}</option>)}</select>
      </div>
    </div>
    <ul className={'ficha-itens ' + vista} aria-label="Bases compatíveis">{achados.map(b => <LinhaDeInventario key={b.id} nome={b.nome} semRotulo={false} rotuloAbrir={b.nome} pressionado={valor === b.id}
      className={valor === b.id ? 'selecionado' : undefined} imagem={<ImagemDoExemplar itemId={b.id}/>} onAbrir={() => { onEscolher(b.id); onFechar(); }}>
      <p>{[efeitoDoExemplar({ itemId: b.id }), ...(b.arma?.propriedades.map(rotuloPropriedadeDaArma) ?? [])].filter(Boolean).join(' · ')}</p>
      {valor === b.id && <p className="item-estado">Selecionada</p>}
    </LinhaDeInventario>)}</ul>
    {!achados.length && <p className="muted" role="status">Nenhuma base encontrada.</p>}
  </Modal>;
}

/** Prévia e escolha num cartão só: vazio mostra o que falta; escolhido mostra o item resultante e permite trocar. */
export function CartaoDeBase({ itemId, valor, nome, quantidade, detalhe, onChange }: { itemId: string; valor: string; nome: string; quantidade: number; /** Ex.: "Não identificado". */ detalhe?: string; onChange: (base: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const bases = basesEscolhiveis(itemId), Icone = bases.every(b => b.armadura) ? Shield : Sword;
  const def = srdItem(itemId), base = valor ? srdItem(valor) : undefined;
  return <div className="cartao-de-base" role="group" aria-label="Equipamento base">
    {base ? <ImagemDoExemplar itemId={itemId} baseItemId={valor}/> : <span className="cartao-de-base-icone" aria-hidden="true"><Icone size={22}/></span>}
    <span className="cartao-de-base-texto">{base ? <>
      <strong>{nome}</strong>
      <small>{[def && raridadeRotulo(def.raridade), efeitoDoExemplar({ itemId, baseItemId: valor }), `×${quantidade}`, detalhe].filter(Boolean).join(' · ')}</small>
      <small>Equipamento base: {base.nome}</small>
    </> : <><strong>Equipamento base</strong><small>Escolha a arma ou armadura para ver o resultado.</small></>}</span>
    <button type="button" className={base ? 'btn-secondary' : 'btn-primary'} aria-label={base ? 'Trocar equipamento base' : 'Escolher equipamento base'} aria-haspopup="dialog" onClick={() => setAberto(true)}>{base ? 'Trocar' : 'Escolher'}</button>
    {aberto && <JanelaDeBase itemId={itemId} valor={valor} onEscolher={onChange} onFechar={() => setAberto(false)}/>}
  </div>;
}

export function SeletorBase({ itemId, valor, onChange, rotulo = 'Equipamento base', vazio = 'Escolher…' }: { itemId: string; valor: string; onChange: (base: string) => void; rotulo?: string; vazio?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!basesEscolhiveis(itemId).length) return null;
  return <>
    <button type="button" className="btn-secondary seletor-base" aria-label={rotulo} aria-haspopup="dialog" onClick={e => { e.preventDefault(); setAberto(true); }}>{(valor && srdItem(valor)?.nome) || vazio}</button>
    {aberto && <JanelaDeBase itemId={itemId} valor={valor} onEscolher={onChange} onFechar={() => setAberto(false)}/>}
  </>;
}
