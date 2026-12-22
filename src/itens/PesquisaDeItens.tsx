/** A pesquisa de itens e documentos, a mesma no inventário do personagem, no do NPC e na escolha de loot: resultado compacto, consulta
 *  integral ao clicar e um "+" para adquirir ou entregar. Quem pode adquirir o quê é decidido por quem usa o componente. */
import { categoriaDaMesa, nomeDaCategoria } from '../catalogue/categorias-de-item';
import { Plus, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { normalizar } from '../catalogue/nucleo/busca';
import { combinaComABusca } from './buscaDeItens';
import { itensDaCampanha, useVersaoCatalogo } from '../catalogue/campanha';
import { itensDoCatalogo, raridadeRotulo, srdItem } from '../catalogue/srd-2014-items';
import type { Documento } from '../compendio/conhecimento';
import { rotuloDoTipo } from '../compendio/tiposDescoberta';
import { LeitorDocumento, ImagemDoDocumento } from '../documentos/Leitor';
import { dadosDaArma } from '../ficha/regrasFicha';
import { Modal } from '../ui/Modal';
import { baseDoItem, basesEscolhiveis, ehItemMagico, precisaDeBase } from './identificacao';
import { efeitoDoExemplar, kg, pesoDoExemplar } from './exemplar';
import { FichaDoExemplar } from './FichaDoExemplar';
import { ImagemDoExemplar } from './ImagemDoExemplar';
import './entrega.css';

type Filtro = 'todos' | 'mundanos' | 'magicos' | 'documentos';
const FILTROS: [Filtro, string][] = [['todos', 'Todos'], ['mundanos', 'Mundanos'], ['magicos', 'Mágicos'], ['documentos', 'Documentos']];
const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

/** As duas linhas secundárias de um item. */
export function linhasDoItem(id: string): string[] {
  const d = srdItem(id); if (!d) return [];
  const magico = ehItemMagico(id), arma = dadosDaArma(id), peso = pesoDoExemplar({ itemId: id });
  // o item genérico não tem dano ou CA próprios: o tipo vem da base fixa ou das bases aceitas
  const fixa = baseDoItem(id), bases = fixa ? [srdItem(fixa)!] : basesEscolhiveis(id);
  const armaMagica = magico && (!!arma || (bases.length > 0 && bases.every(b => b.arma))), armaduraMagica = magico && !d.armadura && bases.length > 0 && bases.every(b => b.armadura && b.armadura.categoria !== 'shield');
  const tipo = armaMagica ? 'Arma mágica' : arma ? `Arma ${d.arma!.categoria === 'martial' ? 'marcial' : 'simples'}` : armaduraMagica ? 'Armadura mágica' : d.armadura ? (d.armadura.categoria === 'shield' ? 'Escudo' : 'Armadura') : nomeDaCategoria(categoriaDaMesa(d));
  const jogo = [efeitoDoExemplar({ itemId: id }), ...(arma?.propriedades ?? []), peso != null ? kg(peso) : null];
  return [
    [tipo, magico ? maiuscula(raridadeRotulo(d.raridade)) : null].filter(Boolean).join(' · '),
    [...(magico ? [d.sintonia ? 'Requer sintonização' : null, precisaDeBase(id) ? 'Escolher base' : null, efeitoDoExemplar({ itemId: id })] : jogo)].filter(Boolean).join(' · '),
  ].filter(Boolean);
}

export function PesquisaDeItens({ rotulo, nomeDoCampo = rotulo, extras = [], permitido, documentos, rotuloDoBotao, onAdicionar, onDocumento, autoFocus, onCriarItem, icone: Icone = Plus }: {
  /** Ícone do botão de cada resultado: + para adicionar (padrão), lupa para só consultar. */ icone?: LucideIcon;
  rotulo: string; nomeDoCampo?: string; /** Itens fora do catálogo de itens (equipamento de origem). */ extras?: { id: string; nome: string }[];
  permitido: (id: string) => boolean; documentos: Documento[]; rotuloDoBotao: (nome: string) => string;
  onAdicionar: (id: string, nome: string) => void; /** Abre a aquisição ou entrega do documento; sem isto, mostra só a leitura. */ onDocumento?: (d: Documento) => void; autoFocus?: boolean; onCriarItem?: (nome: string) => void;
}) {
  const [limite, setLimite] = useState(30);
  const [texto, setTexto] = useState(''), [filtro, setFiltro] = useState<Filtro>('todos'), [consulta, setConsulta] = useState<{ item?: { id: string; nome: string }; doc?: Documento }>();
  useVersaoCatalogo();
  const termo = normalizar(texto.trim()), ativa = termo.length >= 2;
  // criações e substituições da campanha primeiro; aparências não identificadas não são entradas de catálogo
  const daMesa = ativa ? itensDaCampanha().filter(x => !x.mascara).map(x => x.item) : [];
  const catalogo = ativa ? [...daMesa, ...itensDoCatalogo().filter(i => !daMesa.some(m => m.id === i.id))].filter(i => combinaComABusca(i, termo)).map(i => ({ id: i.id, nome: i.nome })) : [];
  const itens = [...catalogo, ...(ativa ? extras.filter(e => combinaComABusca(e, termo) && !catalogo.some(c => c.id === e.id)) : [])]
    .filter(i => permitido(i.id) && filtro !== 'documentos' && (filtro === 'todos' || (filtro === 'magicos') === ehItemMagico(i.id)))
    .sort((a, b) => Number(normalizar(b.nome).startsWith(termo)) - Number(normalizar(a.nome).startsWith(termo)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const mostrados = itens.slice(0, limite);
  const docs = ativa && (filtro === 'todos' || filtro === 'documentos') ? documentos.filter(d => normalizar(d.title).includes(termo)).slice(0, 8) : [];
  const adicionar = (id: string, nome: string) => { setConsulta(undefined); onAdicionar(id, nome); };
  const abrirDoc = (d: Documento) => (onDocumento ? onDocumento(d) : setConsulta({ doc: d }));
  return <div className="pesquisa-itens">
    <label>{rotulo}<input type="search" aria-label={nomeDoCampo} placeholder="Digite ao menos 2 letras" autoFocus={autoFocus} value={texto} onChange={e => { setTexto(e.target.value); setLimite(30); }}/></label>
    <div className="pesquisa-filtros" role="group" aria-label="Filtrar resultados">{FILTROS.map(([v, r]) => <button key={v} type="button" className={filtro === v ? 'ativo' : ''} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>
    {ativa && <ul className="pesquisa-lista" aria-label="Resultados da pesquisa de itens">
      {docs.map(d => <li key={d.entryId}>
        <button type="button" className="pesquisa-abrir" aria-label={`Consultar ${d.title}`} onClick={() => abrirDoc(d)}><ImagemDoDocumento doc={d} tamanho={40}/>
          <span><strong>{d.title}</strong><small>Documento · {rotuloDoTipo(d.type)}</small><small>{d.owner ? `Com ${d.owner}` : 'Sem proprietário'}</small></span></button>
        {onDocumento && <button type="button" className="btn-secondary pesquisa-mais" aria-label={rotuloDoBotao(d.title)} onClick={() => abrirDoc(d)}><Plus size={14} aria-hidden="true"/></button>}
      </li>)}
      {mostrados.map(i => <li key={i.id}>
        <button type="button" className="pesquisa-abrir" aria-label={`Consultar ${i.nome}`} onClick={() => setConsulta({ item: i })}><ImagemDoExemplar itemId={i.id}/>
          <span><strong>{i.nome}</strong>{linhasDoItem(i.id).map(l => <small key={l}>{l}</small>)}</span></button>
        <button type="button" className="btn-secondary pesquisa-mais" aria-label={rotuloDoBotao(i.nome)} onClick={() => adicionar(i.id, i.nome)}><Icone size={14} aria-hidden="true"/></button>
      </li>)}
      {itens.length > mostrados.length && <li className="pesquisa-resto"><button type="button" className="btn-link" onClick={() => setLimite(l => l + 60)}>Mostrar mais ({itens.length - mostrados.length})</button></li>}
      {!itens.length && !docs.length && <li className="muted" role="status">Nenhum item disponível com esse nome.
        {filtro !== 'documentos' && onCriarItem && <button type="button" className="btn-secondary" onClick={() => onCriarItem(texto.trim())}>Criar item personalizado</button>}
      </li>}
    </ul>}
    {consulta?.item && <Modal titulo={consulta.item.nome} onFechar={() => setConsulta(undefined)} sistema="sistema-dnd" largura={560}
      acoes={<button type="button" className="btn-primary" onClick={() => adicionar(consulta.item!.id, consulta.item!.nome)}><Icone size={14} aria-hidden="true"/> {rotuloDoBotao(consulta.item.nome)}</button>}>
      <div className="janela-exemplar"><FichaDoExemplar item={{ id: "consulta", itemId: consulta.item.id, quantity: 1 }} imagem={<ImagemDoExemplar itemId={consulta.item.id}/>}/></div>
    </Modal>}
    {consulta?.doc && <Modal titulo={consulta.doc.title} onFechar={() => setConsulta(undefined)} sistema="sistema-dnd" largura={560}><LeitorDocumento doc={consulta.doc}/></Modal>}
  </div>;
}
