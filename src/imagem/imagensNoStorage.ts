/** Imagens da campanha como arquivos no Storage (migração 0068), em vez de texto base64 dentro do banco.
 *  Cada imagem vira `campaign-images/<campanha>/<sha256 do conteúdo>.<ext>`, num bucket público: o endereço não se adivinha, nunca muda
 *  (o conteúdo define o nome), e o navegador e a rede do Supabase guardam o arquivo por 1 ano. Assim cada aparelho baixa cada imagem
 *  uma vez só, em vez de recebê-la de novo dentro de cada leitura. A mesma imagem enviada duas vezes vira um arquivo só.
 *  Sem a 0068 no banco, nada muda: as imagens continuam indo como texto. */
import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET_IMAGENS = "campaign-images";
const UM_ANO = "31536000";
const EXTENSOES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

export const ehDataUrl = (v: unknown): v is string => typeof v === "string" && /^data:image\/(webp|png|jpeg);base64,/.test(v);
export const ehImagemNoStorage = (v: unknown): v is string => typeof v === "string" && /^https:\/\/[^/\s]+\/storage\/v1\/object\/public\/campaign-images\//.test(v);

export function bytesDaDataUrl(d: string): { tipo: string; bytes: Uint8Array } {
  const virgula = d.indexOf(",");
  const tipo = /^data:([^;]+)/.exec(d)?.[1] ?? "image/webp";
  const texto = atob(d.slice(virgula + 1));
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
  return { tipo, bytes };
}
export async function resumoSha256(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer));
  return Array.from(h, b => b.toString(16).padStart(2, "0")).join("");
}

/** O banco aceita endereços de arquivo? Uma pergunta por cliente (a resposta vale a sessão). */
const capacidades = new WeakMap<SupabaseClient, Promise<boolean>>();
export function temImagensNoStorage(client: SupabaseClient): Promise<boolean> {
  let p = capacidades.get(client);
  if (!p) {
    p = Promise.resolve(client.rpc("codex_image_files_capability")).then(r => !r.error && r.data === true, () => false);
    capacidades.set(client, p);
    void p.then(ok => { if (!ok) setTimeout(() => capacidades.delete(client), 300_000); });   // a migração pode chegar durante a sessão
  }
  return p;
}

/** Envia a imagem (data URL) como arquivo e devolve o endereço público e o resumo. Já existir (a mesma imagem) não é erro. */
export async function enviarImagem(client: SupabaseClient, cid: string, dataUrl: string): Promise<{ url: string; hash: string }> {
  const { tipo, bytes } = bytesDaDataUrl(dataUrl);
  const ext = EXTENSOES[tipo];
  if (!ext) throw Error("Use JPEG, PNG ou WebP.");
  const hash = await resumoSha256(bytes);
  const caminho = `${cid}/${hash}.${ext}`;
  const balde = client.storage.from(BUCKET_IMAGENS);
  const r = await balde.upload(caminho, new Blob([bytes as unknown as ArrayBuffer], { type: tipo }), { contentType: tipo, upsert: false, cacheControl: UM_ANO });
  if (r.error && !jaExiste(r.error)) throw Error("Não foi possível enviar a imagem. Nada foi alterado.");
  return { url: balde.getPublicUrl(caminho).data.publicUrl, hash };
}
function jaExiste(e: unknown): boolean {
  const x = e as { statusCode?: string | number; status?: number; message?: string };
  return String(x.statusCode ?? x.status ?? "") === "409" || /already exists|duplicate/i.test(x.message ?? "");
}

/** Antes de gravar: a imagem em texto vira arquivo, se o banco já aceita. Outros valores ('nenhuma', nulo, endereço) passam como estão. */
export async function paraArquivo<T>(client: SupabaseClient, cid: string, imagem: T): Promise<T> {
  if (!ehDataUrl(imagem) || !(await temImagensNoStorage(client))) return imagem;
  return (await enviarImagem(client, cid, imagem)).url as T;
}
/** O mesmo para a lista de serviços de um comércio (cada serviço pode ter `image`). */
export async function servicosParaArquivo<T extends { image?: string }>(client: SupabaseClient, cid: string, servicos: T[] | undefined): Promise<T[] | undefined> {
  if (!servicos?.some(s => ehDataUrl(s.image))) return servicos;
  return Promise.all(servicos.map(async s => ehDataUrl(s.image) ? { ...s, image: await paraArquivo(client, cid, s.image) } : s));
}

/** As imagens antigas (texto) que o mestre ainda tem nesta campanha: padrões, galerias, recipientes e serviços. */
async function imagensAntigas(client: SupabaseClient, cid: string): Promise<string[]> {
  const achadas = new Set<string>();
  const juntar = (v: unknown) => { if (ehDataUrl(v)) achadas.add(v); };
  const [padroes, galeria, depositos] = await Promise.all([
    client.rpc("codex_discovery_images", { p_campaign: cid }),
    client.rpc("codex_gallery_list", { p_campaign: cid }),
    client.from("codex_storages").select("image, services").eq("campaign_id", cid),
  ]);
  if (!padroes.error) Object.values((padroes.data ?? {}) as Record<string, unknown>).forEach(juntar);
  if (!galeria.error) ((galeria.data ?? []) as { image?: unknown }[]).forEach(g => juntar(g.image));
  if (!depositos.error) ((depositos.data ?? []) as { image?: unknown; services?: { image?: unknown }[] }[]).forEach(d => { juntar(d.image); (d.services ?? []).forEach(s => juntar(s?.image)); });
  return [...achadas];
}

const emAndamento = new Map<string, Promise<number>>();
/** Mudança única, feita pelo aplicativo do mestre: cada imagem antiga vira arquivo e o banco troca o texto pelo endereço (guardando a
 *  cópia do texto). Uma imagem que falhar fica como está e é tentada de novo na próxima abertura. Devolve quantas imagens mudaram. */
export function moverImagensAntigas(client: SupabaseClient, cid: string): Promise<number> {
  const atual = emAndamento.get(cid);
  if (atual) return atual;
  const p = (async () => {
    if (!(await temImagensNoStorage(client))) return 0;
    let movidas = 0;
    for (const d of await imagensAntigas(client, cid)) {
      try {
        const { url, hash } = await enviarImagem(client, cid, d);
        const r = await client.rpc("codex_image_move", { p_campaign: cid, p_hash: hash, p_url: url });
        if (!r.error) movidas++;
      } catch { /* fica para a próxima vez */ }
    }
    return movidas;
  })();
  emAndamento.set(cid, p);
  return p;
}
