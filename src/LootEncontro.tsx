import {useDenominacoesDaCampanha} from './RegistrosContext';
import {CartaoMoedas} from './moedas/CartaoMoedas';
import {ConteudoDoArmazenamento} from './npc/Comercio';
import {depositoDoPreparado,lootDoDeposito} from './recipientePreparado';
import { useDocumentosParaAdicionar } from "./documentos/AquisicaoDeDocumento";
import { LeitorDocumento } from "./documentos/Leitor";
// Seção "Loot e recompensas" da página do encontro: configuração (recompensas gerais e recipientes) e andamento (encontrado, coletado, distribuído).
// O mesmo andamento aparece na Iniciativa durante o combate. Com os encontros na campanha, distribuir entrega no inventário.
import { ClipboardList, Pencil, Undo2 } from "lucide-react";
import { itemPorNome } from "./itens/itemPorNome";
import { LinhaDeInventario } from "./itens/CartaoDoExemplar";
import { ControleDeQuantidade } from "./ui/ControleDeQuantidade";
import { ImagemDoTesouro } from "./itens/ImagemDoExemplar";
import { JanelaDoExemplar } from "./itens/JanelaDoExemplar";
import { RecipientesNoEncontro, useRecipientesVinculados } from "./RecipientesNoEncontro";
import { InventarioNpc } from "./npc/InventarioNpc";
import { Modal } from "./ui/Modal";
import { useState, type ReactNode } from "react";
import { useConfirmar } from "./ui/Confirmar";
import { configurarCriatura, type Encontro } from "./combate";
import { chaveDaOrigem, DistribuirContext, motivoIndisponivel, nomeDaOrigem } from "./tesouroDoEncontro";
import { useDistribuicaoDoEncontro } from "./DistribuicaoDoEncontro";
import { LootEditor } from "./LootEditor";
import { Quantidade } from "./itens/Entrega";
import { useEntregaDeLoot, type ColetaDoEncontro as Coleta } from "./compendio/lootDeDescobertas";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { BarraDeSelecao, useSelecaoDe } from "./ui/SelecaoMultipla";
import { ROTULO_MOEDA, OBTENCAO_PADRAO, textoDoTeste, ajustarDistribuicao, estadoObtencao, podeDistribuirLoot, registrarEntrega, registrarObtencao, situacaoDaEntrega, restante, type ItemLoot, type LinhaLoot } from "./loot";

type Rapida = { quantidade: number; cd?: number; mudar: (patch: { quantidade?: number; cd?: number | null }) => void };
function Linha({ l, enc, salvar, entrega, marcado, onAlternar, onDistribuir, onEditar, narrativa, selecaoApenas, rapida }: { rapida?: Rapida; selecaoApenas?: boolean; narrativa?: boolean; onEditar?: () => void; l: LinhaLoot; enc: Encontro; salvar: (e: Encontro) => void; /** Com os encontros na campanha, "Distribuir" entrega de verdade. */ entrega: boolean; marcado: boolean; onAlternar?: () => void; onDistribuir: () => void }) {
  const [qtd, setQtd] = useState("1"), [vendo, setVendo] = useState(false);
  const falta = restante(l), n = Math.min(Number(qtd), falta), situacao = situacaoDaEntrega(l), nome = l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome, desfazivel = l.distribuida - (l.entregue ?? 0);
  const podeEntregar = podeDistribuirLoot(enc, l, narrativa);
  const obtencao = estadoObtencao(enc, l);
  const estado = l.distribuida ? situacao : obtencao === "aguardando" ? "Aguardando teste"
    : obtencao === "nao_obtido" ? "Não obtido" : podeEntregar ? situacao : "Criatura viva";
  const acoes = [
    ...(onEditar ? [{ rotulo: "Editar item", icone: Pencil, acao: onEditar }] : []),
    ...(!l.descobertaId && entrega && podeEntregar ? [{ rotulo: "Só registrar (sem inventário)", icone: ClipboardList, acao: () => salvar(registrarEntrega(enc, l.id, falta)) }] : []),
    ...(!l.descobertaId && desfazivel > 0 ? [{ rotulo: "Desfazer distribuição", icone: Undo2, acao: () => salvar(ajustarDistribuicao(enc, l.id, -desfazivel)) }] : []),
  ];
  const documentos = useDocumentosParaAdicionar(true), documento = l.descobertaId ? documentos.find(d => d.entryId === l.descobertaId) : undefined;
  const itemIdEf = l.itemId ?? (l.moeda || l.descobertaId ? undefined : itemPorNome(l.nome));
  const consultavel = !l.moeda && (!l.descobertaId || !!documento);
  return <><LinhaDeInventario nome={nome} imagem={<ImagemDoTesouro linha={{ ...l, itemId: itemIdEf }}/>} acoes={acoes} onAbrir={consultavel ? () => setVendo(true) : undefined}
    selecao={onAlternar ? { marcado, onAlternar } : undefined}
    controles={<>
      {rapida && <span className="loot-rapida" key={`${rapida.quantidade}:${rapida.cd ?? ""}`}>
        <span className="loot-qtd">Qtd <ControleDeQuantidade valor={rapida.quantidade} min={Math.max(1, l.distribuida)} max={999} rotulo={nome}
          onAjustar={d => rapida.mudar({ quantidade: Math.max(1, l.distribuida, Math.min(999, rapida.quantidade + d)) })}/></span>
        <label>CD<input type="number" inputMode="numeric" min={1} max={40} defaultValue={rapida.cd ?? ""} placeholder="—" aria-label={`CD de obtenção de ${nome}`}
          onBlur={e => { const t = e.target.value.trim(), n = Number(t); if (!t) { if (rapida.cd !== undefined) rapida.mudar({ cd: null }); } else if (Number.isInteger(n) && n >= 1 && n <= 40 && n !== rapida.cd) rapida.mudar({ cd: n }); }}/></label></span>}
      {!selecaoApenas && podeEntregar && entrega && <button type="button" className="btn-secondary" aria-label={`Distribuir ${nome}`} onClick={onDistribuir}>Distribuir</button>}
      {podeEntregar && !entrega && !l.descobertaId && <>
        {l.quantidade > 1 && <Quantidade valor={qtd} onChange={setQtd} max={falta} rotulo={`Quantidade a mover de ${nome}`}/>}
        <button type="button" className="btn-secondary" onClick={() => salvar(registrarEntrega(enc, l.id, n))} aria-label={`Distribuir ${nome}`}>Distribuir</button>
      </>}
    </>}>
    <span className="loot-status">{!rapida && <span className="item-quantidade">×{l.quantidade}</span>}{!rapida && l.cd !== undefined && <span>CD {l.cd}</span>}<span>{estado === "Parcialmente distribuído" ? `Parcial, restam ${falta}` : estado}</span></span>
    {l.descricao && <span>{l.descricao}</span>}
    {l.descobertaId && !entrega && falta > 0 && <span>Distribuir um documento exige os encontros salvos na campanha e a migração 0027.</span>}
  </LinhaDeInventario>
  {vendo && (itemIdEf || documento
    ? <JanelaDoExemplar item={{ id: l.id, itemId: itemIdEf ?? "", baseItemId: l.baseItemId, imageId: l.imageId, quantity: l.quantidade, customName: l.nome, description: l.descricao }} nome={documento?.title ?? nome} acoes={[]} onFechar={() => setVendo(false)} documento={documento && <LeitorDocumento doc={documento}/>}/>
    : <Modal titulo={nome} onFechar={() => setVendo(false)} largura={480} sistema="sistema-dnd"><div className="janela-exemplar"><ImagemDoTesouro linha={l}/>{l.descricao && <p>{l.descricao}</p>}<p>Quantidade: {l.quantidade}{l.cd !== undefined ? ` · ${textoDoTeste(l)}` : ""} · {estado}</p></div></Modal>)}
  </>;

}

/** Andamento do loot, agrupado por origem. Cada grupo é recolhível; grupos resolvidos começam fechados. */
type ConfiguracaoDeTesouro = { permiteCD?: boolean; itens: readonly ItemLoot[]; rotulo: string; editar: (itens: ItemLoot[]) => void };

export function AndamentoLoot({ enc, salvar, coleta, filtro, semTitulo, distribuirOrigem, configuracao, narrativa = false, selecaoApenas = false, topo }: { topo?: ReactNode; selecaoApenas?: boolean; narrativa?: boolean; configuracao?: ConfiguracaoDeTesouro; distribuirOrigem?: string; enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta; /** Mostra só as linhas que passam; o encontro inteiro continua sendo o que se salva. */ filtro?: (l: LinhaLoot) => boolean; /** Já está dentro da origem (criatura, tesouro geral, recipiente). */ semTitulo?: boolean }) {
  const {ativas}=useDenominacoesDaCampanha();
  const todas=(enc.atual?.loot??[]).filter(l=>!filtro||filtro(l));
  const linhas = todas.filter(l=>!l.moeda||ativas.includes(l.moeda));
  const carteira=Object.fromEntries(['cp','sp','ep','gp','pp'].map(m=>[m,todas.filter(l=>l.moeda===m).reduce((n,l)=>n+Math.max(0,l.quantidade-l.distribuida),0)]));
  const disponiveis = linhas.filter(l => podeDistribuirLoot(enc, l, narrativa));
  const entrega = useEntregaDeLoot(coleta), sel = useSelecaoDe(entrega ? disponiveis.map(l => l.id) : []), [distribuindo, setDistribuindo] = useState<string[]>();
  const [editando, setEditando] = useState<string>();
  const alvo = configuracao?.itens.find(i => i.id === editando);
  const nomeDe = (l: LinhaLoot) => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome);
  const grupos = new Map<string, { titulo: string; linhas: LinhaLoot[] }>();
  for (const l of linhas) {
    const chave = chaveDaOrigem(l);
    const nome = nomeDaOrigem(enc, l);
    const titulo = l.origem.tipo === "criatura" ? `Tesouro de ${nome}` : nome;
    (grupos.get(chave) ?? grupos.set(chave, { titulo, linhas: [] }).get(chave)!).linhas.push(l);
  }
  if (!grupos.size) return configuracao ? <>{topo && <div className="loot-acoes">{topo}</div>}<LootEditor permiteCD={configuracao.permiteCD} rotulo={configuracao.rotulo} itens={configuracao.itens} onChange={configuracao.editar}/></> : null;
  return <div className="loot-andamento" role="group" aria-label={semTitulo ? "Itens e moedas" : "Tesouro"}>
    {todas.some(l=>l.moeda)&&<CartaoMoedas leitura carteira={carteira} ativas={ativas} onDefinir={()=>{}}/>}
    {(distribuirOrigem && entrega || topo) && <div className="loot-acoes">
    {distribuirOrigem && entrega && <button type="button" className="btn-primary"
      aria-label={`Distribuir tesouro de ${distribuirOrigem}`} disabled={!disponiveis.length || (sel.ativa && !sel.n)} title={!disponiveis.length ? motivoIndisponivel(enc, linhas) : undefined} onClick={() => setDistribuindo(sel.ativa ? sel.marcados : disponiveis.map(l => l.id))}>{sel.ativa ? `Distribuir selecionados (${sel.n})` : "Distribuir tesouro"}</button>}
    {topo}</div>}
    {distribuirOrigem && entrega && !disponiveis.length && linhas.length > 0 && <p className="muted" role="status">{motivoIndisponivel(enc, linhas)}: o tesouro desta origem ainda não pode ser distribuído.</p>}
    {(!semTitulo || selecaoApenas) && entrega && <BarraDeSelecao selecao={sel} acoes={!selecaoApenas ? <button type="button" className="btn-primary" onClick={() => setDistribuindo([...sel.marcados])}>Distribuir</button> : undefined}/>}
    {[...grupos.entries()].map(([k, g]) => <section key={k} className="loot-grupo">
      {!semTitulo && <h4>{g.titulo} <small className="muted">({g.linhas.filter(l => restante(l) <= 0).length}/{g.linhas.length} distribuídos)</small></h4>}
      <ul className="ficha-itens lista tesouro-itens">{g.linhas.filter(l=>!l.moeda||sel.ativa).map(l => <Linha key={l.id} l={l} enc={enc} salvar={salvar} entrega={entrega} narrativa={narrativa} selecaoApenas={selecaoApenas} marcado={sel.marcado(l.id)} onAlternar={sel.ativa && disponiveis.includes(l) ? () => sel.alternar(l.id) : undefined} onDistribuir={() => setDistribuindo([l.id])} onEditar={configuracao?.itens.some(i => i.id === l.lootId) ? () => setEditando(l.lootId) : undefined} rapida={(() => { const it = configuracao?.itens.find(i => i.id === l.lootId); return it && !it.moeda && configuracao?.permiteCD ? { quantidade: it.quantidade, cd: it.cd, mudar: p => configuracao.editar(configuracao.itens.map(i => { if (i.id !== it.id) return i; const { cd: _c, ...resto } = i; void _c; const cd = p.cd === undefined ? i.cd : p.cd ?? undefined; return { ...resto, ...(p.quantidade ? { quantidade: p.quantidade } : {}), ...(cd ? { cd } : {}) }; })) } : undefined; })()}/>)}</ul>
    </section>)}
    {configuracao && <LootEditor permiteCD={configuracao.permiteCD} rotulo={configuracao.rotulo} itens={configuracao.itens} onChange={configuracao.editar} modo="adicionar"/>}
    {configuracao && alvo && <Modal titulo={`Editar ${alvo.nome}`} onFechar={() => setEditando(undefined)} largura={520}>
      <LootEditor permiteCD={configuracao.permiteCD} rotulo={configuracao.rotulo} itens={[alvo]} modo="editar" onChange={itens => {
        configuracao.editar(configuracao.itens.flatMap(i => i.id === alvo.id ? itens : [i]));
        if (!itens.length) setEditando(undefined);
      }}/>
    </Modal>}
    {distribuindo && coleta && <JanelaDistribuicao encontroId={enc.id} linhas={disponiveis.filter(l => distribuindo.includes(l.id))} nomeDe={nomeDe} origemDe={l => nomeDaOrigem(enc, l)} subtitulo={`Recompensas de ${enc.nome}`} coleta={coleta}
      onFechar={() => setDistribuindo(undefined)} onConcluido={() => { setDistribuindo(undefined); sel.limpar(); }}/>}
  </div>;
}

/** Npcs com inventário persistente que participam do encontro: coletar tira de lá (uma vez só) e registra nas recompensas. */
export const npcsDoEncontro = (enc: Encontro) => [...new Map(enc.participantes.filter(p => p.ref?.tipo === "npc").map(p => [p.ref!.id, p])).values()];

/** Loot durante o combate: os mesmos componentes da página do encontro, sem sair da Iniciativa. */
export function LootDoCombate({ encontros, salvar, coleta }: { encontros: readonly Encontro[]; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const [aberto, setAberto] = useState(false);
  const comLoot = encontros.filter(e => (e.atual?.loot?.length ?? 0) > 0 || npcsDoEncontro(e).length > 0 || (e.armazenamentos?.length ?? 0) > 0);
  if (!comLoot.length) return null;
  // o que uma criatura viva carrega ainda não é tesouro encontrado
  const pendentes = comLoot.reduce((n, e) => n + (e.atual?.loot ?? []).filter(l => podeDistribuirLoot(e, l)).length, 0);
  // em janela: abrir e fechar não move combatentes, turno nem rolagem
  return <section className="enc-loot ini-loot" aria-label="Tesouro do combate">
    <h3><button type="button" className="btn-secondary" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(true)}>Tesouro do combate{pendentes ? ` (${pendentes} a distribuir)` : ""}</button></h3>
    {aberto && <Modal titulo="Tesouro do combate" largura={960} onFechar={() => setAberto(false)}>{comLoot.map(enc => <TesouroDoEncontroNoCombate key={enc.id} enc={enc} salvar={salvar} coleta={coleta}/>)}</Modal>}
  </section>;
}


/** Um encontro dentro do combate: cada origem continua separada, e "Distribuir tudo" leva criaturas, tesouro geral e recipientes numa única janela. */
function TesouroDoEncontroNoCombate({ enc, salvar, coleta }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const dados = useRecipientesVinculados(enc), entrega = useEntregaDeLoot(coleta), [todos, setTodos] = useState(false);
  const { pedir, janela, disponiveis } = useDistribuicaoDoEncontro({ enc, salvar, coleta, linhasVinculadas: dados.linhas, aoConcluir: dados.ler });
  return <section aria-label={`Tesouro de ${enc.nome}`}>
    <h4>{enc.nome}</h4>
    {coleta && entrega && disponiveis.length > 0 && <button type="button" className="btn-secondary" onClick={() => setTodos(true)}>Distribuir tudo de {enc.nome}</button>}
    {coleta && npcsDoEncontro(enc).map(p => <section key={p.ref!.id} aria-label={p.nome}><h5>Inventário de {p.nome}</h5><InventarioNpc noteId={p.ref!.id} nome={p.nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>)}
    <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta}/>
    <DistribuirContext.Provider value={pedir}>{enc.armazenamentos?.length ? <RecipientesNoEncontro enc={enc} salvar={salvar} dados={dados}/> : null}</DistribuirContext.Provider>
    {janela}
    {todos && coleta && <JanelaDistribuicao encontroId={enc.id} linhas={disponiveis} nomeDe={l => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome)} origemDe={l => nomeDaOrigem(enc, l)} subtitulo={`Recompensas de ${enc.nome}`} coleta={coleta}
      onFechar={() => setTodos(false)} onConcluido={() => { setTodos(false); dados.ler(); }}/>}
  </section>;
}

/** Tesouro privado de uma instância numa janela própria (atalho do chip de tesouro). */
export function LootDaCriatura({ enc, criaturaId, nome, npcId, salvar, coleta, onFechar }: { enc: Encontro; criaturaId: string; nome: string; npcId?: string; salvar: (e: Encontro) => void; coleta?: Coleta; onFechar: () => void }) {
  return <Modal titulo={`Tesouro de ${nome}`} onFechar={onFechar} largura={620}><TesouroDaCriatura enc={enc} criaturaId={criaturaId} nome={nome} npcId={npcId} salvar={salvar} coleta={coleta}/></Modal>;
}

/** O tesouro de uma instância (obtenção, resultados, distribuição): a aba Tesouro da ficha e a janela acima usam este mesmo conteúdo. */
export function TesouroDaCriatura({ enc, criaturaId, nome, npcId, salvar, coleta }: { enc: Encontro; criaturaId: string; nome: string; npcId?: string; salvar: (e: Encontro) => void; coleta?: Coleta }) {
  const [entrada, total] = useState(""), [narrativa, setNarrativa] = useState(false), [corrigindo, corrigir] = useState(false),[editandoTesouro,setEditandoTesouro]=useState(false), [confirmarColeta, pedirColeta] = useConfirmar();
  const criatura = enc.atual?.criaturas.find(c => c.id === criaturaId);
  const doCorpo = (l: LinhaLoot) => l.origem.tipo === "criatura" && l.origem.criaturaId === criaturaId;
  // o que a criatura carrega pode ser definido ou ajustado em pleno combate; o encontro normaliza as linhas de loot depois de gravar
  const participante = enc.participantes.find(x => x.id === (criatura?.participanteId??criaturaId.split('#')[0]));
  const n = criaturaId.slice(criaturaId.lastIndexOf("#") + 1), proprio = participante?.individuais?.[n]?.loot;
  const atuais = proprio ?? participante?.loot ?? [];
  const regra = (participante ? configurarCriatura(participante, Number(n)).obtencao : undefined) ?? OBTENCAO_PADRAO;
  const condicionados = (enc.atual?.loot ?? []).some(l => doCorpo(l) && l.cd !== undefined);
  const resultados = criatura?.resultadosObtencao ?? [];
  const podeTentar = regra.tentativas === null || resultados.length < regra.tentativas;
  const registrar = () => {
    const atualizado = registrarObtencao(enc, criaturaId, Number(entrada), regra, corrigindo);
    if (atualizado !== enc) { salvar(atualizado); total(""); corrigir(false); }
  };
  // grupo antigo: o loot é só desta criatura; criatura individual: é o do participante
  const editar = (loot: ItemLoot[]) => participante && salvar({ ...enc, participantes: enc.participantes.map(x => {
    if (x.id !== participante.id) return x;
    if (x.quantidade > 1) return { ...x, individuais: { ...x.individuais, [n]: { ...x.individuais?.[n], loot } } };
    const { loot: _l, ...resto } = x; void _l; return loot.length ? { ...resto, loot } : resto;
  }) });
  if(!criatura&&participante)return <TesouroPreparado participante={participante} itens={atuais} nome={nome} gravar={editar}/>;
  const derrotada = criatura?.situacao === "derrotada", mostrarForm = derrotada && (podeTentar || corrigindo);
  const editarTesouro = !npcId && participante ? <><button type="button" className="btn-secondary" onClick={() => setEditandoTesouro(true)}>Editar tesouro</button>{editandoTesouro && <Modal titulo={`Editar tesouro de ${nome}`} onFechar={() => setEditandoTesouro(false)} largura={720}><LootEditor permiteCD itens={atuais} onChange={editar} rotulo={nome}/></Modal>}</> : undefined;
  return <div className="tesouro-criatura">{confirmarColeta}
    {npcId && coleta && <section aria-label={`Inventário de ${nome}`}><h5>Inventário de {nome}</h5><InventarioNpc noteId={npcId} nome={nome} coleta={{ ...coleta, encontroId: enc.id }}/></section>}
    <div className="loot-obtencao">
      <p className="loot-estado">{criatura && <strong>{derrotada ? "Derrotada" : "Viva"}</strong>}
        {condicionados && <span className="loot-config" aria-label="Configuração de obtenção">{[`Teste: ${regra.teste}`, regra.tempo, regra.tentativas === null ? "tentativas sem limite" : `${regra.tentativas} ${regra.tentativas === 1 ? "tentativa" : "tentativas"}`].filter(Boolean).join(" · ")}</span>}</p>
      {condicionados && <>
        {!!resultados.length && !corrigindo && <p className="loot-resultado-linha" role="status"><span>{regra.teste}: <strong>{resultados.join(" · ")}</strong></span>
          {derrotada && <><button type="button" className="btn-link" aria-label="Corrigir último resultado" onClick={() => { corrigir(true); total(String(resultados.at(-1))); }}>Corrigir</button>
          <button type="button" className="btn-link" onClick={() => pedirColeta({ titulo: "Desfazer coleta", texto: `Apagar os resultados do teste de ${nome}? Os materiais voltam a ficar aguardando um novo teste (o que já foi distribuído não muda).`, acao: "Desfazer coleta", perigo: true, fazer: () => { if (!enc.atual) return; salvar({ ...enc, atual: { ...enc.atual, criaturas: enc.atual.criaturas.map(x => { if (x.id !== criaturaId) return x; const { resultadosObtencao: _r, testesObtencao: _t, ...resto } = x as typeof x & { testesObtencao?: unknown }; void _r; void _t; return resto; }) } }); total(""); corrigir(false); } })}>Desfazer coleta</button></>}</p>}
        {mostrarForm && <form className="loot-resultado" onSubmit={e => { e.preventDefault(); registrar(); }}>
          <label>{corrigindo ? "Novo resultado" : "Resultado do teste"}<input type="number" required step={1} aria-label="Resultado total do teste" value={entrada} onChange={e => total(e.target.value)}/></label>
          <button type="submit" className="btn-primary" aria-label={corrigindo ? "Salvar correção" : "Registrar resultado"} disabled={!entrada.trim()}>{corrigindo ? "Salvar" : "Registrar"}</button>
          {corrigindo && <button type="button" className="btn-link" aria-label="Cancelar correção" onClick={() => { corrigir(false); total(""); }}>Cancelar</button>}
        </form>}
      </>}
      {criatura?.situacao === "viva" && <label className="mov-pagar"><input type="checkbox" checked={narrativa} onChange={e => setNarrativa(e.target.checked)}/> Permitir entrega narrativa desta criatura</label>}
    </div>
    <AndamentoLoot enc={enc} salvar={salvar} coleta={coleta} filtro={doCorpo} semTitulo selecaoApenas narrativa={narrativa} distribuirOrigem={nome} topo={editarTesouro}
      configuracao={!npcId && participante ? { itens: atuais, rotulo: `loot de ${nome}`, editar, permiteCD: true } : undefined}/>
  </div>;
}

/** O inventário compartilhado também consulta o tesouro ainda preparado; não inicia nem modifica o encontro por abrir a ficha. */
function TesouroPreparado({participante,itens,nome,gravar}:{participante:Encontro['participantes'][number];itens:ItemLoot[];nome:string;gravar:(loot:ItemLoot[])=>void}){
 const [editando,setEditando]=useState(false);
 return <div className="ficha-pilha"><button type="button" className="btn-secondary" onClick={()=>setEditando(true)}>Editar tesouro</button><p className="muted">Consulta antes do encontro. Itens sem CD usam obtenção direta; testes existentes são preservados.</p>
  <ConteudoDoArmazenamento emJanela d={depositoDoPreparado({id:participante.id,nome,itens})} preparado={{salvar:(items,coins)=>gravar(lootDoDeposito(itens,items,coins))}}/>
  {editando&&<Modal titulo={`Editar tesouro de ${nome}`} onFechar={()=>setEditando(false)} largura={720}><LootEditor permiteCD itens={itens} onChange={gravar} rotulo={nome}/></Modal>}
 </div>;
}
