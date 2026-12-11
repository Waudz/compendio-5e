/** Item criado pelo jogador (ou copiado de um item que o banco ainda não libera): um exemplar sobre o objeto de origem, que o banco
 *  já aceita. Nome em `customName`, descrição em `description`, o resto em `proprio`. Não tem bônus nem efeito mecânico algum. */
import type { SrdItem } from '../catalogue/item-schema';
import type { Carteira } from '../moedas/moedas';

export const ITEM_PROPRIO = 'background-trinket';
export type CategoriaPropria = 'outro' | 'alimento' | 'tesouro' | 'pocao' | 'equipamento' | 'ferramenta' | 'mercadoria' | 'material-criatura' | 'pergaminho' | 'arma' | 'armadura';
export const CATEGORIAS_PROPRIAS: readonly [CategoriaPropria, string][] = [
  ['outro', 'Outros'], ['alimento', 'Alimento ou bebida'], ['tesouro', 'Joia, pedra ou arte'], ['pocao', 'Poção'], ['equipamento', 'Equipamento'],
  ['ferramenta', 'Ferramenta'], ['mercadoria', 'Material ou mercadoria'], ['material-criatura', 'Material de criatura'], ['pergaminho', 'Pergaminho'], ['arma', 'Arma'], ['armadura', 'Armadura'],
];
export type DadosProprios = {
  categoria: SrdItem['categoria'] | 'outro'; peso?: number; valor?: { v: number; u: keyof Carteira };
  /** Imagem reduzida (data URL), guardada no próprio exemplar. */ imagem?: string;
  /** Item da lista do Compêndio que deu origem ao exemplar. */ ref?: string;
};
export const rotuloDaCategoriaPropria = (c: DadosProprios['categoria']) => CATEGORIAS_PROPRIAS.find(([v]) => v === c)?.[1] ?? 'Outros';
export const ehProprio = <T extends { itemId: string; proprio?: DadosProprios }>(i: T) => i.itemId === ITEM_PROPRIO && !!i.proprio;
/** Some ao ser usado: comida, bebida, poção e pergaminho. */
export const proprioConsumivel = (d: DadosProprios | undefined) => !!d && ['alimento', 'pocao', 'pergaminho'].includes(d.categoria);

/** Reduz a imagem escolhida para caber no exemplar (lado maior de 160 px). */
export async function reduzirImagem(arquivo: File, lado = 160): Promise<string> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(bitmap.width * escala));
  tela.height = Math.max(1, Math.round(bitmap.height * escala));
  tela.getContext('2d')!.drawImage(bitmap, 0, 0, tela.width, tela.height);
  const webp = tela.toDataURL('image/webp', 0.82);
  const url = webp.startsWith('data:image/webp') ? webp : tela.toDataURL('image/jpeg', 0.82);
  if (url.length > 60_000) throw new Error('imagem_grande');
  return url;
}
