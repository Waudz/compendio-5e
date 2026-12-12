/** Monta o texto de um ataque no formato do bloco de estatísticas do Bestiário (o mesmo que as rolagens de acerto e dano leem).
 *  Serve ao editor de habilidades: a partir de uma arma do catálogo e dos atributos e da proficiência da criatura, ou dos campos digitados à mão. */
import type { SrdItem } from '../catalogue/item-schema';
import type { Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';

type Texto = Monstro['acoes'][number];
export type CamposDeAtaque = {
  /** Corpo a corpo, à distância ou os dois (arma de arremesso). */ tipo: 'corpo' | 'distancia' | 'ambos';
  bonus: number; /** Ex.: "1,5 m" ou "6/18 m" (alcance ou distância). */ alcance: string;
  /** Ex.: "1d6 + 2". */ dano: string; /** Ex.: "perfurante". */ tipoDeDano: string; descricao?: string;
};
const ROTULO_DANO: Record<string, string> = { bludgeoning: 'contundente', piercing: 'perfurante', slashing: 'cortante' };
export const modificador = (valor: number) => Math.floor((valor - 10) / 2);
/** Bônus de proficiência pelo nível de desafio (regra de 2014). */
export const proficienciaPorND = (nd: number) => (nd < 5 ? 2 : nd < 9 ? 3 : nd < 13 ? 4 : nd < 17 ? 5 : nd < 21 ? 6 : nd < 25 ? 7 : nd < 29 ? 8 : 9);
const metros = (n: number) => String(n).replace('.', ',');
const sinal = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);
const soma = (dado: string, mod: number) => (mod === 0 ? dado : `${dado} ${mod < 0 ? '-' : '+'} ${Math.abs(mod)}`);
/** Média do dano (arredondada para baixo, como no SRD); nulo se a fórmula não for "NdM ± K" ou um número. */
export function mediaDaFormula(formula: string): number | null {
  const f = formula.replace(/\s+/g, '').replace('−', '-');
  const d = /^(\d{1,3})d(\d{1,3})([+-]\d{1,3})?$/.exec(f);
  if (d) return Math.floor(Number(d[1]) * (Number(d[2]) + 1) / 2 + Number(d[3] ?? 0));
  return /^\d{1,4}$/.test(f) ? Number(f) : null;
}
const parcela = (dano: string, tipo: string) => { const m = mediaDaFormula(dano); return `${m !== null && !/^\d+$/.test(dano.trim()) ? `${m} (${dano.trim()})` : dano.trim()} de dano${tipo.trim() ? ` ${tipo.trim()}` : ''}`; };
/** O texto da ação a partir dos campos (nada além do formato já usado pelas ações do Bestiário). */
export function textoDoAtaque(c: CamposDeAtaque): string {
  const abertura = c.tipo === 'corpo' ? 'Ataque Corpo a Corpo com Arma' : c.tipo === 'distancia' ? 'Ataque à Distância com Arma' : 'Ataque Corpo a Corpo ou à Distância com Arma';
  const rotulo = c.tipo === 'distancia' ? 'distância' : 'alcance';
  const alcance = c.alcance.trim() ? `, ${rotulo ? `${rotulo} ` : ''}${c.alcance.trim()}` : '';
  const dano = c.dano.trim() ? ` Acerto: ${parcela(c.dano, c.tipoDeDano)}.` : '';
  const extra = c.descricao?.trim() ?? '';
  // um complemento que continua a frase do dano (", ou 5 (1d8) …", ", mais 7 …") se cola ao dano; o resto vira outra frase
  if (extra.startsWith(',') && dano.endsWith('.')) return `${abertura}: ${sinal(c.bonus)} para atingir${alcance}, um alvo.${dano.slice(0, -1)}${extra}`;
  return `${abertura}: ${sinal(c.bonus)} para atingir${alcance}, um alvo.${dano}${extra ? ` ${extra}` : ''}`;
}

const normaliza = (t: string) => t.replace(/\s+/g, ' ').trim();
/** O inverso de `textoDoAtaque`: lê os campos de um ataque já escrito. Só devolve algo quando o texto regenerado fica IDÊNTICO ao original
 *  (qualquer ataque fora do formato continua em texto livre, sem risco de mudar o que as rolagens leem). */
export function lerCamposDoAtaque(texto: string): CamposDeAtaque | null {
  const m = /^Ataque (Corpo a Corpo ou à Distância|Corpo a Corpo|à Distância) com Arma: ([+-]\d+) para atingir(?:, (?:alcance|distância) (.+?))?, um alvo\.(?: Acerto: (?:\d+ \(([^)]+)\)|(\d+)) de dano ?([^.,]*?)(?=[.,]|$))?(.*)$/s.exec(normaliza(texto));
  if (!m) return null;
  const tipo: CamposDeAtaque['tipo'] = m[1] === 'Corpo a Corpo' ? 'corpo' : m[1] === 'à Distância' ? 'distancia' : 'ambos';
  let resto = (m[7] ?? '').trim();
  if (resto.startsWith('.')) resto = resto.slice(1).trim();
  const campos: CamposDeAtaque = { tipo, bonus: Number(m[2]), alcance: m[3] ?? '', dano: (m[4] ?? m[5] ?? '').trim(), tipoDeDano: (m[6] ?? '').trim(), descricao: resto };
  return normaliza(textoDoAtaque(campos)) === normaliza(texto) ? campos : null;
}
/** Ataque gerado por uma arma do catálogo, com os atributos e a proficiência da criatura (Força ou Destreza, o que for melhor em armas sutis ou à distância). */
export function ataqueDaArma(arma: SrdItem, criatura: Pick<Monstro, 'atributos' | 'nd'>): Texto | null {
  const a = arma.arma; if (arma.categoria !== 'arma' || !a?.dano) return null;
  const forca = modificador(criatura.atributos.str), destreza = modificador(criatura.atributos.dex);
  const distancia = a.alcance === 'ranged', sutil = a.propriedades.includes('finesse');
  const mod = distancia ? destreza : sutil ? Math.max(forca, destreza) : forca;
  const arremesso = !distancia && a.propriedades.includes('thrown') && a.arremessoM;
  const tipo: CamposDeAtaque['tipo'] = distancia ? 'distancia' : arremesso ? 'ambos' : 'corpo';
  const alcanceNormal = a.alcanceM ?? { normal: a.propriedades.includes('reach') ? 3 : 1.5 };
  const faixa = (x: { normal: number; longo?: number }) => `${metros(x.normal)}${x.longo ? `/${metros(x.longo)}` : ''} m`;
  const alcance = tipo === 'distancia' ? faixa(alcanceNormal) : tipo === 'ambos' ? `${faixa(alcanceNormal)} ou distância ${faixa(a.arremessoM!)}` : faixa(alcanceNormal);
  const dado = a.dano.dado, tipoDano = a.dano.tipo ? ROTULO_DANO[a.dano.tipo] : '';
  let descricao: string | undefined;
  if (a.danoDuasMaos && a.danoDuasMaos.dado !== dado) descricao = undefined;
  let texto = textoDoAtaque({ tipo, bonus: mod + proficienciaPorND(criatura.nd), alcance, dano: soma(dado, mod), tipoDeDano: tipoDano, descricao });
  if (a.danoDuasMaos && a.danoDuasMaos.dado !== dado) texto = texto.replace(/\.(\s*)$/, `, ou ${parcela(soma(a.danoDuasMaos.dado, mod), a.danoDuasMaos.tipo ? ROTULO_DANO[a.danoDuasMaos.tipo] : tipoDano)} se usada com duas mãos para fazer um ataque corpo a corpo.$1`);
  return { n: arma.nome, en: arma.en && arma.en !== 'Custom' ? arma.en : arma.nome, t: texto, tr: true, grupo: 'ACTION' };
}
