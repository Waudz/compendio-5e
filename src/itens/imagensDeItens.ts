/** Aparência de imagem dos exemplares (0035): a imagem escolhida para o exemplar (`imageId`) ou o padrão da galeria do item na campanha.
 *  Leitura em lote com cache; enquanto carrega o estado é neutro, para o padrão não aparecer antes da imagem própria. */
import { useEffect, useSyncExternalStore } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { useCodexApi, type CodexApi, type ImagemDeItem } from '../compendio/conhecimento';

type Pedido = { itens: Set<string>; ids: Set<string> };
const porId = new Map<string, string | null>(), porItem = new Map<string, string | null>(), pendentes = new Map<string, Pedido>(), inscritos = new Set<() => void>();
const capacidade = new WeakMap<CodexApi, Promise<boolean>>();
let versao = 0, geracao = 0;
const avisar = () => { versao++; inscritos.forEach(f => f()); };
const inscrever = (f: () => void) => { inscritos.add(f); return () => { inscritos.delete(f); }; };
const chaveItem = (cid: string, itemId: string) => `${cid}|${itemId}`, chaveId = (cid: string, id: string) => `${cid}|${id}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Esquece o que foi lido (a galeria mudou) e avisa quem está na tela. */
export function reiniciarImagensDeItens() { geracao++; porId.clear(); porItem.clear(); pendentes.clear(); avisar(); }
// outra pessoa pode ter mudado a galeria: ao voltar para a janela ou quando o conhecimento muda, relê-se tudo
if (typeof window !== 'undefined') { window.addEventListener('focus', reiniciarImagensDeItens); }

const temGaleria = (api: CodexApi | null) => {
  if (!api?.imagensDeItens || !api.bancoDeGaleriasDeItens) return Promise.resolve(false);
  let p = capacidade.get(api);
  if (!p) { p = api.bancoDeGaleriasDeItens().catch(() => false); capacidade.set(api, p); }
  return p;
};

function pedir(api: CodexApi, cid: string, itemId?: string, imageId?: string) {
  const antes = pendentes.get(cid);
  const pedido = antes ?? { itens: new Set<string>(), ids: new Set<string>() };
  if (itemId) pedido.itens.add(itemId);
  if (imageId) pedido.ids.add(imageId);
  pendentes.set(cid, pedido);
  if (antes) return;
  setTimeout(() => {
    pendentes.delete(cid);
    const itens = [...pedido.itens], ids = [...pedido.ids], desde = geracao;
    for (let n = 0; n < Math.max(itens.length, ids.length, 1); n += 60) {   // o servidor aceita 60 de cada vez
      const lote = { itens: itens.slice(n, n + 60), ids: ids.slice(n, n + 60) };
      void api.imagensDeItens!(cid, lote.itens, lote.ids).catch((): ImagemDeItem[] => []).then(lidas => {
        if (desde !== geracao) return;   // a galeria mudou no meio do caminho: esta resposta já é velha
        for (const id of lote.ids) porId.set(chaveId(cid, id), lidas.find(l => l.id === id)?.image ?? null);
        for (const item of lote.itens) porItem.set(chaveItem(cid, item), lidas.find(l => l.itemId === item)?.image ?? null);
        avisar();
      });
    }
  }, 0);
}

/** Item cuja galeria um exemplar usa: o do catálogo; o não identificado usa a da base mundana (ou a própria), nunca revela a identidade. */
export const itemDaGaleria = (i: { itemId: string; baseItemId?: string }) => (i.itemId.startsWith('unid-') ? i.baseItemId ?? i.itemId : i.itemId);

/** `url`: imagem a mostrar; `null`: nenhuma própria (use a do catálogo); `undefined`: ainda carregando (mostre o estado neutro). */
export function useImagemDeItem(itemId: string, imageId?: string): string | null | undefined {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const ok = !!cid && !!api?.imagensDeItens;
  const valido = ok && imageId && UUID.test(imageId) ? imageId : undefined;
  // o padrão do item não vale para o exemplar não identificado: a identidade do item não pode transparecer
  const usaPadrao = ok && !itemId.startsWith('unid-');
  useSyncExternalStore(inscrever, () => versao);
  const geracaoAtual = geracao;   // uma releitura geral refaz o pedido de quem ainda não tem imagem
  const doExemplar = valido ? porId.get(chaveId(cid!, valido)) : undefined, doItem = usaPadrao ? porItem.get(chaveItem(cid!, itemId)) : undefined;
  const lerExemplar = !!valido && doExemplar === undefined, lerItem = usaPadrao && doItem === undefined && !doExemplar;
  useEffect(() => {
    if (!api || !cid || (!lerExemplar && !lerItem)) return;
    let vivo = true;
    void temGaleria(api).then(tem => {
      if (!vivo) return;
      if (!tem) { if (lerExemplar) porId.set(chaveId(cid, valido!), null); if (lerItem) porItem.set(chaveItem(cid, itemId), null); avisar(); return; }
      pedir(api, cid, lerItem ? itemId : undefined, lerExemplar ? valido : undefined);
    });
    return () => { vivo = false; };
  }, [api, cid, itemId, valido, lerExemplar, lerItem, geracaoAtual]);
  if (valido && doExemplar === undefined) return undefined;   // aparência própria a caminho: estado neutro
  if (doExemplar) return doExemplar;                          // a imagem própria vale mais que o padrão do item
  if (!usaPadrao) return null;
  return doItem;                                              // undefined enquanto carrega
}
