/** Imagens dos registros: versão grande (até 1600 px) e miniatura (até 400 px) em WebP, feitas no aparelho antes do envio.
 *  Foto de celular tem 3 a 5 MB; quem só olha um cartão não precisa dela. A miniatura fica ao lado da grande, com o nome derivado (ver `caminhoDaMiniatura`). */
export const LADO_GRANDE = 1600, LADO_MINIATURA = 400, LADO_MAXIMO_MINIATURA_NA_TELA = 480;

/** O nome da miniatura é o da imagem com o primeiro dígito trocado (xor 8): continua um UUID válido da mesma pasta, então as regras de acesso do Storage valem sem mudança. */
export function caminhoDaMiniatura(path: string): string {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/)([0-9a-f])(.{35})$/.exec(path);
  return m ? m[1] + (parseInt(m[2], 16) ^ 8).toString(16) + m[3] : path;
}

async function paraWebp(bitmap: ImageBitmap, lado: number, qualidade: number): Promise<Blob | null> {
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(bitmap.width * escala)); tela.height = Math.max(1, Math.round(bitmap.height * escala));
  const ctx = tela.getContext("2d");
  if (ctx) ctx.imageSmoothingQuality = "high";   // o padrão ("low") deixa a miniatura serrilhada e mole
  ctx?.drawImage(bitmap, 0, 0, tela.width, tela.height);
  const b = await new Promise<Blob | null>(r => tela.toBlob(r, "image/webp", qualidade));
  return b && b.type === "image/webp" ? b : null;
}

/** Sem suporte do navegador (ou arquivo ilegível), devolve o original e nenhuma miniatura: o envio segue como antes. */
export async function reduzirParaEnvio(file: File): Promise<{ grande: Blob; miniatura: Blob | null }> {
  try {
    if (typeof createImageBitmap !== "function") return { grande: file, miniatura: null };
    const bitmap = await createImageBitmap(file);
    const grande = await paraWebp(bitmap, LADO_GRANDE, 0.85), miniatura = await paraWebp(bitmap, LADO_MINIATURA, 0.8);
    bitmap.close?.();
    // já pequena (e menor que a refeita): fica a original
    return { grande: grande && grande.size < file.size ? grande : file, miniatura };
  } catch { return { grande: file, miniatura: null }; }
}
