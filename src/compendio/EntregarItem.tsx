/** Entrega de um item pelo mestre, identificado ou não, e identificação posterior. As duas operações são atômicas no servidor. */
import { apresentacaoNaoIdentificada, basesEscolhiveis, mascaraDe, nomeNaoIdentificado, precisaDeBase, somenteBase } from '../itens/identificacao';
import { useItensAbertos } from './dadosDaCampanha';
import { useState } from 'react';
import { Gift } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarRegistros } from '../registrosStore';
import { avisarConhecimento, useCodexApi, useConhecimento, type Mascara } from './conhecimento';
import { useIdentidades } from './consulta';
import { useMemo } from 'react';
import { srdItem, srdItemFile } from '../catalogue/srd-2014-items';
import { useDefinicao } from './definicoes';
import { ehMagico, nomeAparentePadrao, useBancoDeItens } from './dadosDaCampanha';
import { ehObjetoMagico, tipoDaDescoberta } from './tiposDescoberta';

export function EntregarItem({ definitionId, nome, nomeAparente, ocultoInicial }: { definitionId: string; nome: string; nomeAparente?: string; /** Começa como não identificado (nome ainda não liberado). */ ocultoInicial?: boolean }) {
  const { active } = useCampaigns(), api = useCodexApi();
  const [open, setOpen] = useState(false);
  if (active?.role !== 'mestre' || !api?.grantItem) return null;
  return <>
    <button type="button" className="btn-secondary" onClick={() => setOpen(true)}><Gift size={15} aria-hidden="true"/> Entregar a um personagem</button>
    {open && <JanelaEntrega definitionId={definitionId} nome={nome} nomeAparente={nomeAparente} ocultoInicial={ocultoInicial} onFechar={() => setOpen(false)}/>}
  </>;
}

export function JanelaEntrega({ definitionId, nome, nomeAparente, ocultoInicial = false, objeto, destinoInicial, onFechar }: { /** Entrega aberta a partir de um inventário. */ destinoInicial?: { id: string; nome: string }; definitionId: string; nome: string; nomeAparente?: string; ocultoInicial?: boolean; /** Entrega o exemplar único de uma Descoberta (também a um NPC), esteja onde estiver. */ objeto?: { entryId: string }; onFechar: () => void }) {
  const { active } = useCampaigns(), api = useCodexApi(), personagens = useIdentidades(), banco = useBancoDeItens(), registros = useConhecimento();
  const definicao = useDefinicao('item', definitionId), item = definicao?.kind === 'item' ? definicao.item : srdItem(definitionId);
  // a identificação é só de item mágico; no exemplar de uma Descoberta, quem decide é o tipo dela
  const descoberta = objeto ? registros.items.find(e => e.id === objeto.entryId) : undefined;
  const magico = descoberta ? ehObjetoMagico(tipoDaDescoberta(descoberta)) : !!item && ehMagico(item);
  const podeOcultar = !banco || magico;
  const [destino, setDestino] = useState(destinoInicial?.id ?? ''), [quantidade, setQuantidade] = useState('1'), [escolha, setEscolha] = useState<boolean>();
  // item mágico começa não identificado; o mestre pode entregar identificado
  const oculto = podeOcultar && (escolha ?? (ocultoInicial || (banco && magico)));
  const [apelido, setApelido] = useState<string>(), [descricao, setDescricao] = useState(''), [baseId, setBaseId] = useState('');
  // item do catálogo: nome neutro e base vêm do próprio catálogo; criação da campanha mantém a escolha livre
  const abertos = useItensAbertos(), doCatalogo = !objeto && !!apresentacaoNaoIdentificada(definitionId), escolhas = doCatalogo ? basesEscolhiveis(definitionId) : [];
  const faltaBase = doCatalogo && precisaDeBase(definitionId, baseId);
  const aparente = apelido ?? nomeAparente ?? (doCatalogo ? nomeNaoIdentificado(definitionId, baseId) : banco ? nomeAparentePadrao(item?.nome ?? nome) : 'Item desconhecido');
  const bases = useMemo(() => srdItemFile().items.filter(i => i.raridade === 'mundano' && (i.arma || i.armadura)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  const [busy, setBusy] = useState(false), [erro, setErro] = useState(''), [feito, setFeito] = useState('');
  // A mesma operação repetida (rede instável) não entrega duas vezes.
  const [operacao, setOperacao] = useState(() => crypto.randomUUID());
  const alvos = [...(destinoInicial && !personagens.items.some(p => p.id === destinoInicial.id) ? [destinoInicial] : []), ...personagens.items.map(p => ({ id: p.id, nome: p.nome })), ...(objeto ? registros.items.filter(e => e.category === 'npc' && !personagens.items.some(p => p.id === e.id)).map(e => ({ id: e.id, nome: `${e.title} (NPC)` })) : [])];
  const q = objeto ? 1 : Number(quantidade), alvo = alvos.find(p => p.id === destino);
  const maximo = oculto && banco ? 20 : 1000;
  const valido = !!alvo && !faltaBase && Number.isInteger(q) && q >= 1 && q <= maximo && (!oculto || !!aparente.trim());
  const mascara = (): Mascara => {
    if (doCatalogo) return mascaraDe(definitionId, { base: baseId, nome: aparente, descricao, comImagem: abertos });
    const base = banco ? bases.find(i => i.id === baseId) : undefined;
    // só a parte mundana acompanha a aparência: ataque, dano e CA, nunca nome, raridade ou efeitos
    const peso = base?.peso ?? item?.peso;   // a carga continua contando
    return { nome: aparente.trim(), descricao: descricao.trim(), ...(banco && peso != null ? { peso } : {}),
      ...(base ? { base: { categoria: base.categoria, ...(base.arma ? { arma: base.arma } : {}), ...(base.armadura ? { armadura: base.armadura } : {}) }, baseItemId: base.id } : {}) };
  };
  const identificada = () => (doCatalogo && abertos ? somenteBase(definitionId, baseId) : null);
  const entregar = () => {
    if (!api || !active || !valido) return;
    const op = objeto ? api.moverObjeto?.(active.campaign.id, objeto.entryId, destino, oculto ? mascara() : null, operacao)
      : api.grantItem?.(active.campaign.id, destino, definitionId, q, oculto ? mascara() : identificada(), operacao);
    if (!op) return;
    setBusy(true); setErro(''); setFeito('');
    op.then(
      () => { setBusy(false); setFeito(`Entregue a ${alvo.nome}.`); setOperacao(crypto.randomUUID()); avisarRegistros(); avisarConhecimento(); },
      e => { setBusy(false); setErro(e instanceof Error ? e.message : 'Não foi possível entregar.'); });
  };
  return <Modal titulo={`Entregar ${nome}`} onFechar={onFechar} ocupado={busy} acoes={<button className="btn-primary" disabled={!valido || busy} onClick={entregar}>Entregar</button>}>
    <div className="cd-form codex-editor">
      <label>Personagem<select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Escolher…</option>{alvos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      {!objeto && <label>Quantidade<input type="number" min={1} max={maximo} value={quantidade} onChange={e => setQuantidade(e.target.value)}/></label>}
      {podeOcultar ? <label className="cd-check"><input type="checkbox" checked={oculto} onChange={e => setEscolha(e.target.checked)}/> Entregar como não identificado</label>
        : objeto && <p className="muted">Entra no inventário como o objeto físico. O título e o conteúdo aparecem conforme o conhecimento da Descoberta.</p>}
      {escolhas.length > 0 && <label>Base mundana<select value={baseId} onChange={e => setBaseId(e.target.value)}><option value="">Escolher…</option>{escolhas.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label>}
      {oculto && <>
        <label>Nome aparente<input value={aparente} maxLength={120} onChange={e => setApelido(e.target.value)}/></label>
        <label>Descrição aparente<textarea value={descricao} maxLength={2000} onChange={e => setDescricao(e.target.value)}/></label>
        {banco && !doCatalogo && <label>Base mundana (opcional)<select value={baseId} onChange={e => setBaseId(e.target.value)}><option value="">Nenhuma</option>{bases.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}</select>
          <small className="muted">Para armas e armaduras: o jogador usa o ataque, o dano e a CA da base, antes e depois de identificar.</small></label>}
        <p className="muted">O jogador recebe somente a aparência. Nome e propriedades verdadeiros ficam no servidor até você identificar o item.</p>
      </>}
      {personagens.loading && <p role="status">Carregando personagens…</p>}
      {personagens.error && <Aviso erro t={personagens.error}/>}
      {erro && <Aviso erro t={erro}/>}
      {feito && <p role="status">{feito}</p>}
    </div>
  </Modal>;
}
