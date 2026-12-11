// 0055: a galeria passa a aceitar "Bilhete" sem perder a verificação dos tipos.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (f: string) => readFileSync(new URL('./migrations/' + f, import.meta.url), 'utf8');
const tipos = (sql: string, depois: string) => [...sql.slice(sql.indexOf(depois)).match(/check \(tipo in \(([^)]*)\)\)/)![1]!.matchAll(/'([^']+)'/g)].map(m => m[1]);

describe('0055', () => {
  it('a galeria aceita os mesmos tipos que o padrão da campanha', () => {
    const galeria = tipos(ler('0055_bilhete_na_galeria.sql'), 'campaign_image_gallery_tipo_check');
    expect(galeria).toEqual(tipos(ler('0029_documentos.sql'), 'campaign_discovery_images_tipo_check'));
    expect(galeria).toContain('Bilhete');
  });
});
