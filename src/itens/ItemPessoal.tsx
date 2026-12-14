/** Item criado no próprio inventário (formulário curto) e, para o mestre, o vínculo desse exemplar a uma definição do catálogo. */
import { useState } from 'react';
import { itemDaCampanha } from '../catalogue/campanha';
import { descricaoDoItem, srdItem } from '../catalogue/srd-2014-items';
import { EditorDefinicao, definicaoEmBranco } from '../compendio/EditorDefinicao';
import { useCodexApi } from '../compendio/conhecimento';
import type { Definicao } from '../compendio/definicoes';
import { MOEDAS, type ChaveMoeda } from '../moedas/moedas';
import type { InventoryEntry } from '../rules/character-domain';
import { Modal } from '../ui/Modal';
import { PesquisaDeItens } from './PesquisaDeItens';
import { SeletorBase } from './SeletorBase';
import { CampoDeValor, SeletorDeImagem } from './CamposDeItem';
import { precisaDeBase } from './identificacao';
import { useCampaigns } from '../CampaignsContext';
import { PropriedadesDoItem, useItemComPropriedades, useLimiteDeDescricao } from './PropriedadesDoItem';
import type { PropriedadesDoExemplar } from './personalizacao';
import { CATEGORIAS_PROPRIAS, ITEM_PROPRIO, type DadosProprios } from './proprio';
import { cabeNoCatalogo, jaNoCatalogo } from './salvarNoCatalogo';
import { iconeDaCategoria } from '../ui/iconesDeEntidade';
import './item-pessoal.css';

export type ItemPessoalPronto = Pick<InventoryEntry, 'customName' | 'quantity' | 'proprio' | 'description' | 'sintonia' | 'raridade' | 'efeitos'> & { /** Criar também a definição no catálogo da campanha. */ noCatalogo?: boolean };

export function ItemPessoal({ inicial, nomeSugerido = '', moedas, rotuloSalvar, catalogo, rapido = false, onSalvar, onFechar }: {
  rapido?: boolean; rotuloSalvar?: string; /** Só o mestre: oferecer (ou exigir, onde o inventário não guarda item pessoal) o catálogo da campanha. */ catalogo?: 'opcional' | 'obrigatorio';
  inicial?: InventoryEntry; nomeSugerido?: string; moedas: readonly ChaveMoeda[];
  onSalvar: (item: ItemPessoalPronto) => void; onFechar: () => void;
}) {
  const d = inicial?.proprio;
  const [nome, setNome] = useState(inicial?.customName ?? nomeSugerido), [quantidade, setQuantidade] = useState(String(inicial?.quantity ?? 1));
  const [categoria, setCategoria] = useState<DadosProprios['categoria']>(d?.categoria ?? 'outro'), [peso, setPeso] = useState(d?.peso != null ? String(d.peso) : '');
  const [valor, setValor] = useState(d?.valor ? String(d.valor.v) : ''), [moeda, setMoeda] = useState<ChaveMoeda>(d?.valor?.u ?? (moedas.includes('gp') ? 'gp' : moedas[0] ?? 'gp'));
  const [descricao, setDescricao] = useState(typeof inicial?.description === 'string' ? inicial.description : ''), [imagem, setImagem] = useState(d?.imagem);
  const mestre = useCampaigns().active?.role !== 'jogador', completo = useItemComPropriedades(), limite = useLimiteDeDescricao();
  const [extra, setExtra] = useState<PropriedadesDoExemplar>({ sintonia: inicial?.sintonia, raridade: inicial?.raridade, efeitos: inicial?.efeitos });
  const comExtras = mestre && completo && !rapido;
  const numero = (t: string) => { const n = Number(t.replace(',', '.')); return t.trim() && Number.isFinite(n) && n >= 0 ? n : undefined; };
  const qtd = Math.floor(numero(quantidade) ?? 0), valido = !!nome.trim() && qtd >= 1 && qtd <= 1_000_000;
  const [marcado, setMarcado] = useState(false), noCatalogo = catalogo === 'obrigatorio' || (catalogo === 'opcional' && marcado);
  const impedimento = !noCatalogo ? '' : !cabeNoCatalogo(categoria) ? 'Armas e armaduras do catálogo precisam de dano ou CA: crie-as pelo Compêndio.'
    : jaNoCatalogo(nome) ? 'Já existe um item com este nome no catálogo da campanha. Escolha-o na pesquisa ou mude o nome.' : '';
  const IconeDaCategoria = iconeDaCategoria(categoria);
  const salvar = () => {
    if (!valido || impedimento) return;
    const p = numero(peso), v = numero(valor);
    onSalvar({ ...(noCatalogo ? { noCatalogo } : {}), customName: nome.trim().slice(0, 120), quantity: qtd, description: descricao.trim() || undefined,
      ...(comExtras ? { sintonia: extra.sintonia, raridade: extra.raridade, efeitos: extra.efeitos } : {}),
      proprio: { categoria, ...(p != null ? { peso: p } : {}), ...(v != null ? { valor: { v, u: moeda } } : {}), ...(imagem ? { imagem } : {}), ...(d?.ref ? { ref: d.ref } : {}) } });
  };
  return <Modal titulo={inicial ? 'Editar item' : 'Criar item personalizado'} onFechar={onFechar} sistema="sistema-dnd" largura={520}
    acoes={<button type="button" className="btn-primary" disabled={!valido || !!impedimento} onClick={salvar}>{rotuloSalvar ?? (inicial ? 'Salvar' : 'Adicionar ao inventário')}</button>}>
    <form className="item-pessoal" onSubmit={e => { e.preventDefault(); salvar(); }}>
      <label className="largo">Nome<input value={nome} maxLength={120} required autoFocus={!window.matchMedia?.('(max-width:700px)').matches} onChange={e => setNome(e.target.value)}/></label>
      {!rapido && <label>Quantidade<input inputMode="numeric" value={quantidade} onChange={e => setQuantidade(e.target.value.replace(/\D/g, ''))}/></label>}
      <label>Categoria<select value={categoria} onChange={e => setCategoria(e.target.value as DadosProprios['categoria'])}>{CATEGORIAS_PROPRIAS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
      {!rapido && <label>Peso (kg, cada)<input inputMode="decimal" value={peso} placeholder="—" onChange={e => setPeso(e.target.value)}/></label>}
      <CampoDeValor valor={valor} moeda={moeda} moedas={MOEDAS.filter(m => moedas.includes(m.chave) || m.chave === moeda).map(m => [m.chave, m.sigla] as const)} onValor={setValor} onMoeda={setMoeda}/>
      <label className="largo">Descrição (opcional)<textarea className="campo-longo" rows={4} maxLength={Math.max(limite, descricao.length)} value={descricao} onChange={e => setDescricao(e.target.value)}/></label>
      {comExtras && <div className="largo item-propriedades"><PropriedadesDoItem valor={extra} onChange={setExtra}/></div>}
      <div className="largo"><SeletorDeImagem imagem={imagem} onChange={setImagem} icone={<IconeDaCategoria aria-hidden="true"/>}/></div>
      {catalogo && <div className="largo item-no-catalogo">
        <label className="check"><input type="checkbox" checked={noCatalogo} disabled={catalogo === 'obrigatorio'} onChange={e => setMarcado(e.target.checked)}/> Salvar também no catálogo da campanha</label>
        <p className="muted">{catalogo === 'obrigatorio' ? 'Neste inventário o item precisa estar no catálogo da campanha.' : 'Permite encontrar e adicionar este item novamente em outros inventários.'}</p>
        {impedimento && <p role="alert" className="notice err">{impedimento}</p>}
      </div>}
      <button type="submit" hidden/>
    </form>
  </Modal>;
}

/** Troca o exemplar para uma definição do catálogo, sem mudar o identificador, a quantidade nem o que é só dele. */
export function VincularAoCatalogo({ item, campaignId, onVincular, onFechar }: {
  item: InventoryEntry; campaignId?: string; onVincular: (vinculado: InventoryEntry) => void; onFechar: () => void;
}) {
  const codex = useCodexApi();
  const [escolhido, setEscolhido] = useState<{ id: string; nome: string }>(), [base, setBase] = useState(''), [nova, setNova] = useState<Definicao>();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const nome = item.customName ?? 'item';
  const criar = () => { const b = definicaoEmBranco('item'); if (b.kind === 'item') setNova({ ...b, nome, item: { ...b.item, nome, ...(item.proprio?.peso != null ? { peso: item.proprio.peso } : {}) } }); };
  const def = escolhido ? srdItem(escolhido.id) : undefined;
  const confirmar = async () => {
    if (!escolhido) return;
    setOcupado(true); setErro('');
    try {
      const { proprio, customName: _nome, ...resto } = item;
      let imageId = item.imageId;
      if (!imageId && proprio?.imagem && campaignId && codex?.adicionarImagemDeItem) imageId = await codex.adicionarImagemDeItem(campaignId, escolhido.id, nome, proprio.imagem, false);
      onVincular({ ...resto, itemId: escolhido.id, ...(imageId ? { imageId } : {}), ...(base ? { baseItemId: base } : {}) });
    } catch { setErro('Não foi possível vincular. Nada foi alterado.'); setOcupado(false); }
  };
  return <><Modal titulo="Vincular ao catálogo" onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={560}
    acoes={<button type="button" className="btn-primary" disabled={ocupado || !escolhido || precisaDeBase(escolhido.id, base || undefined)} onClick={() => void confirmar()}>Confirmar vínculo</button>}>
    {!escolhido ? <>
      <p>Escolha a definição de <strong>{nome}</strong>. Nada muda até confirmar.</p>
      <PesquisaDeItens rotulo="Pesquisar no catálogo" permitido={id => id !== ITEM_PROPRIO} documentos={[]} rotuloDoBotao={n => `Escolher ${n}`} onAdicionar={(id, n) => setEscolhido({ id, nome: n })}/>
      {codex?.saveDefinition && <button type="button" className="btn-secondary" onClick={criar}>Criar nova definição</button>}
    </> : <>
      <dl className="ficha-dados">
        <div className="ficha-par"><dt>Hoje</dt><dd>{nome} · {item.quantity} un.</dd></div>
        <div className="ficha-par"><dt>Passa a ser</dt><dd>{escolhido.nome} · {item.quantity} un.</dd></div>
      </dl>
      {def && <p className="muted">{itemDaCampanha(escolhido.id)?.descricao ?? descricaoDoItem(def)}</p>}
      <p className="muted">Nome, peso, valor e propriedades passam a vir do catálogo. A quantidade, a imagem e a descrição deste exemplar ficam.</p>
      {def && def.raridade !== 'mundano' && <p role="note" className="notice">Item mágico: o jogador passa a ver o nome e as propriedades dele.</p>}
      {precisaDeBase(escolhido.id) && <SeletorBase itemId={escolhido.id} valor={base} rotulo="Base do item" onChange={setBase}/>}
      <button type="button" className="btn-link" onClick={() => { setEscolhido(undefined); setBase(''); }}>Escolher outra</button>
      {erro && <p role="alert">{erro}</p>}
    </>}
  </Modal>
    {nova && <EditorDefinicao inicial={nova} titulo="Criar no catálogo" onFechar={() => setNova(undefined)} onSalvo={(id, _r, d) => { setNova(undefined); setEscolhido({ id, nome: d.nome }); }}/>}
  </>;
}
