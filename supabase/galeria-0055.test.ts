// 0055: a galeria passa a aceitar "Bilhete" sem perder a verificação dos tipos nem o tipo "Item" da 0035.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (f: string, pasta = 'migrations') => readFileSync(new URL(`./${pasta}/` + f, import.meta.url), 'utf8');
const tipos = (sql: string, depois: string) => [...sql.slice(sql.indexOf(depois)).match(/check \(tipo in \(([^)]*)\)\)/)![1]!.matchAll(/'([^']+)'/g)].map(m => m[1]);

describe('0055', () => {
  it('a galeria aceita os tipos do padrão da campanha e mantém o "Item" da 0035', () => {
    const galeria = tipos(ler('0055_bilhete_na_galeria.sql'), 'campaign_image_gallery_tipo_check');
    expect(galeria).toEqual([...tipos(ler('0029_documentos.sql'), 'campaign_discovery_images_tipo_check'), 'Item']);
    expect(galeria).toContain('Bilhete');
    for (const t of tipos(ler('0035_galerias_de_itens_e_aparencia.sql'), 'campaign_image_gallery_tipo_check')) expect(galeria).toContain(t);
  });
  it('o rollback volta exatamente aos tipos da 0035 e não apaga imagens', () => {
    const down = ler('0055_bilhete_na_galeria_down.sql', 'rollback');
    expect(tipos(down, 'add constraint campaign_image_gallery_tipo_check')).toEqual(tipos(ler('0035_galerias_de_itens_e_aparencia.sql'), 'add constraint campaign_image_gallery_tipo_check'));
    expect(down).not.toMatch(/\bdelete\b|\bupdate\b/i);
  });
});
