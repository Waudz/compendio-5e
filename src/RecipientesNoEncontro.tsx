// Recipientes cadastrados no Compêndio (um baú de uma masmorra, por exemplo) usados num encontro (0040).
// O encontro guarda só a referência: o conteúdo nunca é copiado. Não há coleta manual: "Distribuir tesouro" retira da origem e entrega aos
// destinatários numa única operação (janela compartilhada). Duplicar ou restaurar o encontro não cria estoque: a cópia aponta para o mesmo recipiente.
import { Package, Unlink, Share2 } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import { CartaoRecipiente } from "./CartaoRecipiente";
import { ImagemRegistro } from "./compendio/VisaoRegistro";
import { RetratoQuadrado } from "./RetratoCombate";
import { idLinha, ROTULO_MOEDA, type ItemLoot, type LinhaLoot, type Moeda, type OrigemLoot } from "./loot";
import { DistribuirContext } from "./tesouroDoEncontro";
import { useCampaigns } from "./CampaignsContext";
import { EVENTO_CODEX, useCodexApi, useConhecimento } from "./compendio/conhecimento";
import { ConteudoDoArmazenamento, JanelaDoArmazenamento, useArmazenamentos, useNomeDoItem, type Deposito } from "./npc/Comercio";
import type { Encontro } from "./combate";
import { Modal } from "./ui/Modal";
import type { AcaoDeMenu } from "./ui/MenuDeAcoes";
import { resumoCompacto } from "./CriaturasEncontro";

export function useRecipientesVinculados(enc: Encontro) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, nomeDe = useNomeDoItem();
  const [emLote, setEmLote] = useState(false), [disponivel, setDisponivel] = useState(false), [capacidade, setCapacidade] = useState(false), [local, setLocal] = useState(false);
  const [todos, setTodos] = useState<Deposito[]>([]), [erro, setErro] = useState("");
  const ids = enc.armazenamentos ?? [];
  useEffect(() => {
    let vivo = true;
    const ler = (pedido: Promise<boolean> | undefined, set: (ok: boolean) => void) =>
      void pedido?.then(ok => { if (vivo) set(ok); }, () => { if (vivo) set(false); });
    ler(api?.armazenamentos?.(), setDisponivel);
    ler(api?.movimentacao?.(), setEmLote);
    ler(api?.distribuirRecipientes?.(), setCapacidade);
    ler(api?.inventarioDeLocalEmEncontros?.(), setLocal);
    return () => { vivo = false; };
  }, [api]);
  const ler = useCallback(() => {
    if (disponivel && cid && api?.todosOsDepositos) {
      void api.todosOsDepositos(cid).then(setTodos, e => setErro(e instanceof Error ? e.message : "Não foi possível ler os recipientes."));
    }
  }, [api, cid, disponivel]);
  useEffect(() => { ler(); window.addEventListener(EVENTO_CODEX, ler); return () => window.removeEventListener(EVENTO_CODEX, ler); }, [ler]);
  const ligados = ids.map(id => todos.find(d => d.id === id && (d.kind === "deposito" || (local && d.kind === "inventario_local")))).filter((d): d is Deposito => !!d);
  const direto = capacidade && !!api?.distribuirOrigens;   // distribuir não exige combate: o estado atual é criado ao pedir
  const linhas = direto ? ligados.flatMap((d): LinhaLoot[] => {
    const origem: OrigemLoot = { tipo: "recompensa", armazenamentoId: d.id, nome: d.name };
    const disponivel = (chave: string, nome: string, quantidade: number): LinhaLoot =>
      ({ id: idLinha(origem, chave), lootId: chave.replace(/^(item|moeda):/, ""), origem, nome, quantidade, coletada: 0, distribuida: 0 });
    return [
      ...d.items.map(i => ({ ...disponivel(`item:${i.id}`, nomeDe(i), i.quantity), itemId: i.itemId, baseItemId: i.baseItemId, imageId: i.imageId })),
      ...(["gp", "sp", "cp"] as const).filter(m => (d.coins[m] ?? 0) > 0)
        .map((m: Moeda) => ({ ...disponivel(`moeda:${m}`, ROTULO_MOEDA[m], d.coins[m]!), moeda: m })),
    ];
  }) : [];
  return { ligados, direto, linhas, emLote, disponivel, ler, nomeDe, erro, todos, local };
}

export function AdicionarRecipienteAoEncontro({ dados, enc, salvar, onFechar, onPreparar }: {
  dados: ReturnType<typeof useRecipientesVinculados>; enc: Encontro; salvar: (e: Encontro) => void; onFechar: () => void; onPreparar: () => void;
}) {
  const [passo, setPasso] = useState<"criar" | "vincular">(), [escolhido, setEscolhido] = useState("");
  const armz = useArmazenamentos({});
  const disponiveis = dados.todos.filter(d => (d.kind === "deposito" || (dados.local && d.kind === "inventario_local")) && !enc.armazenamentos?.includes(d.id));
  const vincular = (id: string) => {
    salvar({ ...enc, armazenamentos: [...(enc.armazenamentos ?? []), id] });
    dados.ler();
    onFechar();
  };
  if (passo === "criar") return <JanelaDoArmazenamento armz={armz} finalidade="deposito" onFechar={onFechar} onCriado={vincular}/>;
  return <Modal titulo={passo === "vincular" ? "Vincular recipiente existente" : "Adicionar recipiente"} onFechar={onFechar}>
    {passo === "vincular" ? <>
      <label>Recipiente<select value={escolhido} onChange={e => setEscolhido(e.target.value)}>
        <option value="">Escolher…</option>
        {disponiveis.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select></label>
      <button type="button" className="btn-primary" disabled={!escolhido} onClick={() => vincular(escolhido)}>Vincular</button>
    </> : <div className="ficha-pilha">
      <button type="button" className="btn-primary" onClick={() => setPasso("criar")}>Criar recipiente persistente</button>
      <button type="button" className="btn-secondary" onClick={() => setPasso("vincular")}>Vincular recipiente existente</button>
      <button type="button" className="btn-link" onClick={onPreparar}>Preparar tesouro desta execução</button>
    </div>}
  </Modal>;
}

/** Cartões dos recipientes vinculados: o mesmo cartão dos preparados. Nome e imagem abrem o inventário compartilhado; distribuir e remover ficam nas reticências. */
export function RecipientesNoEncontro({ enc, salvar, dados }: { enc: Encontro; salvar: (e: Encontro) => void; dados: ReturnType<typeof useRecipientesVinculados> }) {
  const itens = useConhecimento().items, pedir = useContext(DistribuirContext), armz = useArmazenamentos({}), [aberto, abrir] = useState<string>();
  const { ligados, disponivel, nomeDe } = dados, inventario = ligados.find(d => d.id === aberto);
  if (!disponivel || !ligados.length) return null;
  const titulo = (id: string | null) => itens.find(x => x.id === id)?.title;
  const retirar = (id: string) => { const novos = (enc.armazenamentos ?? []).filter(x => x !== id); salvar({ ...enc, armazenamentos: novos.length ? novos : undefined }); };
  const resumoDe = (d: Deposito) => resumoCompacto([
    ...d.items.map(i => ({ id: i.id, nome: nomeDe(i), quantidade: i.quantity })),
    ...(["gp", "sp", "cp"] as const).filter(m => (d.coins[m] ?? 0) > 0).map((m: Moeda) => ({ id: `m-${m}`, nome: ROTULO_MOEDA[m], quantidade: d.coins[m]!, moeda: m } as ItemLoot)),
  ]);
  const acoesDe = (d: Deposito): AcaoDeMenu[] => [
    { rotulo: "Consultar inventário", icone: Package, acao: () => abrir(d.id) },
    ...(pedir ? [{ rotulo: "Distribuir tesouro", icone: Share2, acao: () => pedir([`s:${d.id}`]) }] : []),
    { rotulo: "Remover do encontro", icone: Unlink, perigo: true, separa: true, acao: () => retirar(d.id) },
  ];
  return <>
    {ligados.map(d => { const dono = itens.find(x => x.id === d.noteId);
      return <CartaoRecipiente key={d.id} nome={d.name} icone={Package} tipo={d.kind === "inventario_local" ? "Inventário do local" : "Recipiente"}
        imagemNo={dono ? <ImagemRegistro entry={dono} tamanho={44}/> : <RetratoQuadrado icone={Package} tamanho={44}/>}
        descricao={[titulo(d.locationId) && `Local: ${titulo(d.locationId)}`, titulo(d.noteId) && `NPC: ${titulo(d.noteId)}`].filter(Boolean).join(" · ") || undefined}
        resumo={resumoDe(d)} origem={`s:${d.id}`} onConsultar={() => abrir(d.id)} acoes={acoesDe(d)}/>; })}
    {inventario && <Modal titulo={inventario.name} onFechar={() => abrir(undefined)} largura={800} sistema="sistema-dnd"
      acoes={pedir ? <button type="button" className="btn-primary" onClick={() => { abrir(undefined); pedir([`s:${inventario.id}`]); }}><Share2 size={14} aria-hidden="true"/> Distribuir tesouro</button> : undefined}>
      <ConteudoDoArmazenamento armz={armz} d={inventario} emJanela onFechar={() => abrir(undefined)}/>
    </Modal>}
  </>;
}
