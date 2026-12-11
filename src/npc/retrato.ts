/** Fonte única do retrato de um NPC: a imagem do registro no Compêndio (bucket privado `codex-assets`, controlado pela chave `image`).
 *  A ficha do NPC lê e grava nela; o retrato antigo, guardado só na ficha, é copiado uma vez para o registro, sem apagar o arquivo. */
import { useEffect, useState } from 'react';
import type { CapaApi } from '../capa';
import type { Conhecimento, CodexApi } from '../compendio/conhecimento';
import { retratoValido, type FichasApi } from '../fichas';
import { juntar, separar, type Enquadramento } from '../imagem/enquadramento';

export async function salvarRetratoNoRegistro(api: CodexApi, cid: string, id: string, imagem: { arquivo?: File; framing?: Enquadramento; remover?: boolean }) {
  const atual = async () => { const e = (await api.list(cid)).find(x => x.id === id); if (!e) throw Error('Registro não encontrado.'); return e; };
  const imagePath = imagem.arquivo ? await api.upload(cid, id, imagem.arquivo) : undefined;
  const e = await atual();   // a versão pode ter mudado durante o envio
  await api.save(cid, id, e.version, { category: e.category, systemId: e.systemId, title: e.title, description: e.description ?? [], secret: e.secret, fields: e.fields ?? {}, sheet: e.sheet,
    definitionId: e.definitionId, instanceId: e.instanceId, registered: e.registered, framing: imagem.framing ?? e.framing, imagePath: imagem.remover ? undefined : imagePath ?? e.imagePath });
}

/** Removido no registro: a ficha não pode trazer a imagem antiga de volta. O arquivo continua guardado. */
export async function esquecerRetratoDaFicha(fichas: FichasApi, id: string) {
  const r = await fichas.carregar(id);
  if (!r.ok || !r.data?.ficha.draft.portrait) return;
  const s = await fichas.salvar(id, r.data.ficha.revision, { ...r.data.ficha.draft, portrait: '' });
  if (!s.ok) throw Error(s.error);
}

async function lerArquivo(referencia: string, capa: CapaApi) {
  let endereco = separar(referencia).base;
  if (endereco.startsWith('storage:')) { const u = await capa.urlDe(endereco.slice('storage:'.length)); if (!u.ok) throw Error(u.error); endereco = u.data; }
  const resposta = await fetch(endereco);
  if (!resposta.ok) throw Error('retrato_indisponivel');
  const blob = await resposta.blob();
  return new File([blob], 'retrato', { type: blob.type });
}

/** Copia o retrato da ficha para o registro que ainda não tem imagem. Nada é revelado: se a chave `image` já estava marcada sem haver
 *  imagem, ela é retirada antes, para os jogadores não passarem a ver o que não viam. */
export async function adotarRetratoDaFicha(api: CodexApi, fichas: FichasApi, capa: CapaApi, cid: string, entry: Conhecimento) {
  if (entry.category !== 'npc' || !entry.characterSheet || entry.imagePath) return false;
  const r = await fichas.carregar(entry.id);
  const retrato = r.ok ? r.data?.ficha.draft.portrait : undefined;
  if (!retratoValido(retrato)) return false;
  const arquivo = await lerArquivo(retrato, capa);
  if (entry.revealed?.includes('image'))
    await api.reveal(cid, entry.id, entry.version, { visible: entry.visible, revealed: entry.revealed.filter(k => k !== 'image'), category: entry.category });
  await salvarRetratoNoRegistro(api, cid, entry.id, { arquivo, framing: separar(retrato).enquadramento });
  return true;
}

// ---------------------------------------------------------------- imagens dos registros como endereços comuns
const enderecos = new Map<string, string>();
async function enderecoDe(api: CodexApi, path: string) {
  let url = enderecos.get(path);
  if (!url) { url = URL.createObjectURL(await api.image(path)); enderecos.set(path, url); }
  return url;
}
/** id do NPC -> endereço da imagem do registro (com o enquadramento), só das que esta pessoa pode ler. */
export function useImagensDeNpcs(api: CodexApi | null | undefined, entries: readonly Conhecimento[]) {
  const alvos = entries.filter(e => e.category === 'npc' && e.imagePath);
  const marca = alvos.map(e => `${e.id}:${e.imagePath}:${JSON.stringify(e.framing ?? null)}`).join('|');
  const [mapa, setMapa] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    let vivo = true;
    if (!api || !alvos.length || typeof URL.createObjectURL !== 'function') { setMapa(m => m.size ? new Map() : m); return; }
    void Promise.all(alvos.map(async e => {
      try { const url = await enderecoDe(api, e.imagePath!); return [e.id, e.framing ? juntar(url, e.framing) : url] as const; } catch { return null; }
    })).then(pares => { if (vivo) setMapa(new Map(pares.filter(p => !!p))); });
    return () => { vivo = false; };
  }, [api, marca]);
  return mapa;
}
