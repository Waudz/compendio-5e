// Imagens que o responsável cadastrou no Compêndio 1.0, associadas ao catálogo do 2.0 (ver docs/ARQUITETURA.md). Os arquivos continuam
// onde estão, no armazenamento público do 1.0; aqui ficam só as associações. Item ou monstro sem imagem usa o ícone padrão.
import mapa from "../catalogue/data/imagens-v1.json";
import { itemDaCampanha } from "../catalogue/campanha";
import { imagemDeObjetoDeDescoberta } from "../compendio/imagensDescoberta";

type Entrada = { chaveV1: string; caminho?: string; url?: string };
const itens = mapa.itens as Record<string, Entrada>, monstros = mapa.monstros as Record<string, Entrada>;
const url = (e: Entrada | undefined) => e?.url ?? (e?.caminho ? mapa.base + e.caminho : null);

// exemplar não identificado: a imagem original vem pelo caminho opaco guardado na aparência
export const imagemDoItem = (id: string): string | null => url(itens[id]) ?? imagemDoCaminho(itemDaCampanha(id)?.item.imagem) ?? imagemDeObjetoDeDescoberta(id);
/** Caminho opaco (sem o ID) da imagem de um item, para a aparência não identificada. */
export const imagensDoCatalogo = (id: string): string | undefined => itens[id]?.caminho;
/** Endereço de um caminho opaco recebido numa aparência. */
export const imagemDoCaminho = (caminho: string | undefined): string | null => (caminho && /^itens\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(caminho) ? mapa.base + caminho : null);
export const imagemDoMonstro = (id: string): string | null => url(monstros[id]);
export const totalDeImagens = () => ({ itens: Object.keys(itens).length, monstros: Object.keys(monstros).length });
