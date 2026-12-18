/** Entrega de um item pelo mestre, identificado ou não, e identificação posterior. As duas operações são atômicas no servidor. */
import { nomeDeExibicao, nomeDoRegistro } from '../rules/nome-exibicao';
import { CartaoDeBase } from '../itens/SeletorBase';
import { PropriedadesDoItem, useItemComPropriedades } from '../itens/PropriedadesDoItem';
import { PersonalizarExemplar, useExemplarPersonalizavel } from '../itens/PersonalizarExemplar';
import type { Personalizacao, PropriedadesDoExemplar } from '../itens/personalizacao';
import { EscolherImagemDoExemplar } from '../itens/GaleriaDoItem';
import { AtributosReais, Identificacao, PersonalizarAparencia, PreviaDoDestinatario, Quantidade, useAparencia } from '../itens/Entrega';
import { DESCRICAO_NAO_IDENTIFICADO, baseDoItem, nomeIdentificado } from '../itens/identificacao';
import { apresentacaoNaoIdentificada, basesEscolhiveis, mascaraDe, nomeNaoIdentificado, precisaDeBase, somenteBase } from '../itens/identificacao';
import { useItensAbertos } from './dadosDaCampanha';
import { useRef, useState } from 'react';
import { avisarSucesso } from '../ui/aviso';
import { Gift } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarRegistros } from '../registrosStore';
import { avisarConhecimento, useCodexApi, useConhecimento, type Mascara } from './conhecimento';
import { useIdentidades } from './consulta';
import { usePosses } from './PosseDaDescoberta';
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
    <button type="button" className="btn-secondary" aria-label="Entregar a um personagem" title="Entregar a um personagem" onClick={() => setOpen(true)}><Gift size={15} aria-hidden="true"/> Entregar</button>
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
  const [aparencia, setAparencia] = useAparencia(), [baseId, setBaseId] = useState(''), [imagemId, setImagemId] = useState<string>();
  // item do catálogo: nome neutro e base vêm do próprio catálogo; criação da campanha mantém a escolha livre
  const abertos = useItensAbertos(), doCatalogo = !objeto && !!apresentacaoNaoIdentificada(definitionId), escolhas = doCatalogo ? basesEscolhiveis(definitionId) : [];
  const faltaBase = doCatalogo && precisaDeBase(definitionId, baseId);
  const padrao = { nome: nomeAparente ?? (doCatalogo ? nomeNaoIdentificado(definitionId, baseId) : banco ? nomeAparentePadrao(item?.nome ?? nome) : 'Item desconhecido'), descricao: doCatalogo ? DESCRICAO_NAO_IDENTIFICADO : '' };
  const aparente = aparencia.nome ?? padrao.nome, descricao = aparencia.descricao ?? padrao.descricao;
  const base = doCatalogo ? baseDoItem(definitionId, baseId) : baseId || undefined;
  const bases = useMemo(() => srdItemFile().items.map(i => srdItem(i.id) ?? i).filter(i => i.raridade === 'mundano' && (i.arma || i.armadura)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  const personalizavel = useExemplarPersonalizavel(), [proprias, setProprias] = useState<Personalizacao>({});
  const completo = useItemComPropriedades(), [extra, setExtra] = useState<PropriedadesDoExemplar>({});
  const comExtras = (m: Mascara | null): Mascara | null => (Object.values(extra).some(v => v !== undefined) && !objeto ? { ...(m ?? { nome: '', identificado: true }), ...extra } : m);
  const [busy, setBusy] = useState(false), [erro, setErro] = useState('');
  // A mesma operação repetida (rede instável) não entrega duas vezes.
  const [operacao] = useState(() => crypto.randomUUID());
  const alvos = [...(destinoInicial && !personagens.items.some(p => p.id === destinoInicial.id) ? [destinoInicial] : []), ...[...personagens.items].sort((a, b) => Number(a.situacao === "npc") - Number(b.situacao === "npc")).map(p => ({ id: p.id, nome: nomeDeExibicao(p.nome, p.alcunha, "both") + (p.situacao === "npc" ? " (NPC)" : "") })), ...(objeto ? registros.items.filter(e => e.category === 'npc' && !personagens.items.some(p => p.id === e.id)).map(e => ({ id: e.id, nome: `${nomeDoRegistro(e)} (NPC)` })) : [])];
  const posses = usePosses(objeto ? [objeto.entryId] : []), donos = objeto ? posses[objeto.entryId] ?? [] : [];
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
  /** A imagem escolhida viaja com o exemplar (identificado ou não); só o item específico de uma Descoberta não a leva. */
  const comImagem = (m: Mascara | null): Mascara | null => (imagemId && !objeto ? { ...(m ?? { nome: '', identificado: true }), imageId: imagemId } : m);
  /** Só no exemplar identificado: o não identificado usa a aparência, para nada oculto aparecer. */
  const comPropriedades = (m: Mascara | null): Mascara | null => (!oculto && (proprias.customName || proprias.description)
    ? { ...(m ?? { nome: '', identificado: true }), ...(proprias.customName ? { customName: proprias.customName } : {}), ...(proprias.description ? { description: proprias.description } : {}) } : m);
  const enviando = useRef(false);
  const entregar = () => {
    if (!api || !active || !valido || enviando.current) return;
    const op = objeto ? api.moverObjeto?.(active.campaign.id, objeto.entryId, destino, oculto ? mascara() : null, operacao)
      : api.grantItem?.(active.campaign.id, destino, definitionId, q, comExtras(comPropriedades(comImagem(oculto ? mascara() : identificada()))), operacao);
    if (!op) return;
    enviando.current = true; setBusy(true); setErro('');
    op.then(
      () => { avisarRegistros(); avisarConhecimento(); avisarSucesso(`Entregue a ${alvo.nome}.`); onFechar(); },
      e => { enviando.current = false; setBusy(false); setErro(e instanceof Error ? e.message : 'Não foi possível entregar.'); });
  };
  const nomeNaPrevia = oculto ? aparente.trim() || padrao.nome : (!objeto && nomeIdentificado(definitionId, base)) || nome;
  return <Modal titulo={`Entregar ${nome}`} onFechar={onFechar} ocupado={busy} acoes={<button type="button" className="btn-primary" disabled={!valido || busy} onClick={entregar}>{donos.length ? 'Transferir' : 'Entregar'}</button>}>
    <div className="cd-form codex-editor entrega-janela">
      <label>Personagem<select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Escolher…</option>{alvos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      {donos.length > 0 && <p role="status">Proprietário atual: {donos.join(', ')}. O exemplar é único e muda de inventário.</p>}
      {!objeto && <div>Quantidade <Quantidade valor={quantidade} onChange={setQuantidade} max={maximo}/></div>}
      {podeOcultar && <Identificacao oculto={oculto} onChange={setEscolha} nome=""/>}
      {doCatalogo && escolhas.length > 0
        ? <CartaoDeBase itemId={definitionId} valor={baseId} onChange={setBaseId} nome={nomeNaPrevia} quantidade={Number.isInteger(q) && q > 0 ? q : 1} detalhe={oculto ? 'Não identificado' : undefined}/>
        : <PreviaDoDestinatario itemId={definitionId} baseItemId={base} nome={nomeNaPrevia} quantidade={Number.isInteger(q) && q > 0 ? q : 1} oculto={oculto} comImagem={abertos}/>}
      {oculto && !faltaBase && <PersonalizarAparencia padrao={padrao} valor={aparencia} onChange={setAparencia}>
        {banco && !doCatalogo && <label>Base mundana (opcional)<select value={baseId} onChange={e => setBaseId(e.target.value)}><option value="">Nenhuma</option>{bases.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label>}
      </PersonalizarAparencia>}
      {!objeto && !faltaBase && <EscolherImagemDoExemplar galeria={oculto ? base || 'aparencia-generica' : definitionId} nome={oculto ? aparente : nome} valor={imagemId} onChange={setImagemId}/>}
      {!objeto && !faltaBase && !oculto && personalizavel && <PersonalizarExemplar key={base ?? ''} itemId={definitionId} baseItemId={base} comImagem={false} valor={proprias} onChange={setProprias}/>}
      {!objeto && !faltaBase && completo && <PropriedadesDoItem itemId={definitionId} valor={extra} onChange={setExtra}/>}
      {!objeto && !faltaBase && <AtributosReais itemId={definitionId} baseItemId={base}/>}
      {personagens.loading && <p role="status">Carregando personagens…</p>}
      {personagens.error && <Aviso erro t={personagens.error}/>}
      {erro && <Aviso erro t={erro}/>}
    </div>
  </Modal>;
}
