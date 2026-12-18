/** Loot dos encontros, o mesmo na página do encontro e na Iniciativa: escolher Descobertas na preparação e entregar ao inventário.
 *  A entrega é uma única operação no servidor (Descobertas, itens e moedas): o destinatário recebe e a linha fica coletada e distribuída. */
import { nomeDeExibicao, nomeDoRegistro } from '../rules/nome-exibicao';
import { apresentacaoNaoIdentificada, baseDoItem, mascaraDe, precisaDeBase, somenteBase } from '../itens/identificacao';
import { SeletorBase } from '../itens/SeletorBase';
import { EscolherImagemDoExemplar } from '../itens/GaleriaDoItem';
import { AtributosReais, Identificacao, PersonalizarAparencia, PreviaDoDestinatario, useAparencia } from '../itens/Entrega';
import { DESCRICAO_NAO_IDENTIFICADO, nomeIdentificado, nomeNaoIdentificado } from '../itens/identificacao';
import { useItensAbertos } from './dadosDaCampanha';
import { useEffect, useState } from 'react';
import { useCompanheirosDoGrupo } from './companheirosDoGrupo';
import { useCiclo } from '../CicloPersonagens';
import { srdItem } from '../catalogue/srd-2014-items';
import type { LinhaLoot } from '../loot';
import type { ColetaNoEncontro } from '../npc/InventarioNpc';
import { useCodexApi, useConhecimento, type Conhecimento, type Mascara } from './conhecimento';
import { useIdentidades } from './consulta';
import { ehMagico, nomeAparentePadrao, useBancoDeItens } from './dadosDaCampanha';
import { usePosses } from './PosseDaDescoberta';
import { ehObjetoMagico, tipoDaDescoberta } from './tiposDescoberta';

export type ColetaDoEncontro = Omit<ColetaNoEncontro, 'encontroId'>;

export function DescobertasParaLoot({ jaIncluidas, onEscolher }: { jaIncluidas: readonly string[]; onEscolher: (d: Conhecimento) => void }) {
  const { items } = useConhecimento();
  const fisicas = items.filter(e => e.category === 'discovery' && !!e.objectDefinitionId);
  const posses = usePosses(fisicas.map(e => e.id));
  if (!fisicas.length) return <p className="muted">Nenhum documento com exemplar. Crie um em Documentos.</p>;
  return <ul className="npc-itens" aria-label="Documentos disponíveis">{fisicas.map(e => {
    const donos = posses[e.id] ?? [], motivo = jaIncluidas.includes(e.id) ? 'já está nesta lista' : donos.length ? `com ${donos.join(', ')}` : '';
    return <li key={e.id}><span>{e.title}{motivo && <small className="muted"> · {motivo}</small>}</span>
      <button type="button" className="btn-secondary" disabled={!!motivo} aria-label={`Adicionar o documento ${e.title}`} onClick={() => onEscolher(e)}>Adicionar</button></li>;
  })}</ul>;
}

/** A entrega de verdade existe com os encontros salvos na campanha e a 0027; sem isso, vale só o registro manual. */
export function useEntregaDeLoot(coleta: ColetaDoEncontro | undefined): boolean {
  const api = useCodexApi(), banco = useBancoDeItens();
  return !!coleta && banco && !!api?.distribuirLoot;
}

/** Alvos de uma entrega de loot: os personagens e os NPCs da campanha. */
export function useAlvosDeLoot() {
  const { items } = useConhecimento(), identidades = useIdentidades();
  // aventureiros e, entre os que viraram NPC, os companheiros (têm ficha e inventário próprios)
  const ciclo = useCiclo();
  const personagens = identidades.items.filter(p => p.situacao !== 'npc' || ciclo.companheiroDe(p.id)).map(p => ({ id: p.id, nome: nomeDeExibicao(p.nome, p.alcunha, "both") + (p.situacao === 'npc' ? ' (companheiro)' : '') }));
  // companheiros que são só NPC do Compêndio (sem ficha): recebem no inventário do NPC, se o servidor souber entregar (0100)
  const api = useCodexApi(), companheirosDoServidor = useCompanheirosDoGrupo(), [entregaANpc, setEntregaANpc] = useState(false);
  useEffect(() => { let vivo = true; void (api?.entregaANpc?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setEntregaANpc(ok); }, () => undefined); return () => { vivo = false; }; }, [api]);
  const idsDeFicha = new Set(identidades.items.map(p => p.id));
  const npcsCompanheiros = entregaANpc ? items.filter(e => e.category === 'npc' && !idsDeFicha.has(e.id) && (e.fields?.companion === 'sim' || companheirosDoServidor?.has(e.id))).map(e => ({ id: e.id, nome: `${nomeDoRegistro(e)} (companheiro)`, npc: true as const })) : [];
  const comNpcs: { id: string; nome: string; npc?: boolean }[] = [...personagens, ...npcsCompanheiros];
  return { personagens, comNpcs, carregando: identidades.loading, todos: [...personagens, ...items.filter(e => e.category === 'npc').map(e => ({ id: e.id, nome: `${nomeDoRegistro(e)} (NPC)` }))] };
}

/** O que a entrega de uma linha de loot pede além de destinatário e quantidade: identificação, base de item genérico, aparência e imagem
 *  do exemplar. É a mesma regra de sempre; a janela de distribuição só a mostra uma vez por linha, ao lado das linhas dela. */
export function useOpcoesDeEntrega(linha: LinhaLoot, nome: string, quantidade: number, aberto = false) {
  const { items } = useConhecimento();
  const entry = linha.descobertaId ? items.find(e => e.id === linha.descobertaId) : undefined;
  const item = !linha.descobertaId && linha.itemId ? srdItem(linha.itemId) : undefined;
  // identificação é coisa de item mágico: documentos, objetos comuns e moedas nunca a pedem
  const magico = entry ? ehObjetoMagico(tipoDaDescoberta(entry)) : !!item && ehMagico(item);
  const [escolha, setEscolha] = useState<boolean>();
  const semNome = magico && (escolha ?? !(entry?.visible && entry.revealed?.includes('name')));
  const abertos = useItensAbertos(), [escolhida, setBase] = useState(''), [aparencia, setAparencia] = useAparencia(), [imagemId, setImagemId] = useState<string>();
  const doCatalogo = !!item && !!linha.itemId && !!apresentacaoNaoIdentificada(linha.itemId);
  // definida na preparação do encontro, a base não é pedida de novo
  const preparada = doCatalogo ? baseDoItem(linha.itemId!, linha.baseItemId) : undefined, base = preparada ?? escolhida;
  const faltaBase = doCatalogo && precisaDeBase(linha.itemId!, base);
  const padrao = { nome: doCatalogo ? nomeNaoIdentificado(linha.itemId!, base) : nomeAparentePadrao(item?.nome ?? nome), descricao: doCatalogo ? DESCRICAO_NAO_IDENTIFICADO : '' };
  const aparente = aparencia.nome?.trim() || padrao.nome, descricao = aparencia.descricao ?? padrao.descricao;
  const mask: Mascara | null = doCatalogo
    ? (semNome ? mascaraDe(linha.itemId!, { base, nome: aparente, descricao, comImagem: abertos }) : abertos ? somenteBase(linha.itemId!, base) : null)
    : semNome ? { nome: aparente, ...(descricao.trim() ? { descricao: descricao.trim() } : {}), ...(item?.peso != null ? { peso: item.peso } : {}) } : null;
  const envio: Mascara | null = imagemId && !linha.descobertaId ? { ...(mask ?? { nome: '', identificado: true }), imageId: imagemId } : mask;
  const tem = doCatalogo || magico || !!item;
  const painel = tem ? <details className="entrega-secao dist-opcoes" open={faltaBase || aberto || undefined}>
    <summary aria-label={`Opções de entrega: ${nome}`}>Opções de entrega{faltaBase ? ' (escolha a base)' : semNome ? ' (não identificado)' : ''}</summary>
    <div className="entrega-loot">
      {doCatalogo && !preparada && <SeletorBase itemId={linha.itemId!} valor={escolhida} onChange={setBase} rotulo={`Base de ${nome}`} vazio="Base…"/>}
      {magico && <Identificacao oculto={semNome} onChange={setEscolha} nome={nome}/>}
      {item && linha.itemId && <>
        <PreviaDoDestinatario itemId={linha.itemId} baseItemId={base || undefined} nome={semNome ? aparente : nomeIdentificado(linha.itemId, base || undefined) ?? nome} quantidade={quantidade > 0 ? quantidade : 1} oculto={semNome} comImagem={abertos}/>
        {semNome && <PersonalizarAparencia padrao={padrao} valor={aparencia} onChange={setAparencia}/>}
        {!linha.descobertaId && <EscolherImagemDoExemplar galeria={semNome ? base || 'aparencia-generica' : linha.itemId} nome={semNome ? aparente : nome} valor={imagemId} onChange={setImagemId}/>}
        <AtributosReais itemId={linha.itemId} baseItemId={base || undefined}/>
      </>}
    </div>
  </details> : null;
  return { envio, faltaBase, semNome, painel };
}
