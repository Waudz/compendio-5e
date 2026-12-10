/** Textos editoriais importados (ver `conteudo-editorial/INSTRUCOES.md`): sobrepõem só campos de texto, por identificador.
 *  Os arquivos originais do catálogo não mudam; imagens, atributos, regras, vínculos e personalizações da campanha ficam como estão.
 *  As criaturas entram por `narrativas`, carregadas sob demanda. */
import itens from './dados/itens.json';
import magias from './dados/magias.json';
import racas from './dados/racas.json';
import classes from './dados/classes.json';
import origens from './dados/origens.json';
import habilidades from './dados/habilidades.json';
import regras from './dados/regras.json';

export type Sobreposicao = Record<string, Record<string, string>>;
const DADOS = { itens, magias, racas, classes, origens, habilidades, regras } as unknown as Record<string, Sobreposicao>;
export type CategoriaEditorial = 'itens' | 'magias' | 'racas' | 'classes' | 'origens' | 'habilidades' | 'regras';
export const textoEditorial = (categoria: CategoriaEditorial, id: string, campo = 'descricao'): string | undefined => DADOS[categoria]?.[id]?.[campo] || undefined;
