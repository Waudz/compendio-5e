/** Consequências do dano que o jogo lembra à mesa (D&D 5e, 2014). São avisos calculados: o estado vital em si continua sendo só o do servidor. */

/** CD do teste de Constituição para manter a concentração: 10 ou metade do dano sofrido, o que for maior. */
export const cdDeConcentracao = (dano: number) => Math.max(10, Math.floor(dano / 2));

/** Quanto do dano sobra depois de zerar os PV (os PV temporários absorvem primeiro). */
export const danoExcedente = (pv: number, temp: number, dano: number) => Math.max(0, dano - temp - pv);

/** Morte instantânea: o dano que sobra depois de zerar os PV é igual ou maior que o máximo de PV. */
export const morteInstantanea = (pv: number, temp: number, maximo: number, dano: number) => maximo > 0 && danoExcedente(pv, temp, dano) >= maximo;

/** Avisos depois de um dano. Só o que a regra determina. O teste de concentração só aparece para quem está concentrado; o dano absorvido
 *  por PV temporários também conta para a CD. Quem cai a 0 PV perde a concentração. */
export function avisosDeDano(pv: number, temp: number, maximo: number, dano: number, concentracao = ""): string[] {
  if (!(dano > 0)) return [];
  const a: string[] = [];
  if (morteInstantanea(pv, temp, maximo, dano)) a.push(`Dano excedente de ${danoExcedente(pv, temp, dano)} (máximo de PV ${maximo}): morte instantânea.`);
  else if (pv > 0 && dano - temp >= pv) a.push("Chegou a 0 PV: inconsciente, com salvaguardas contra a morte.");
  else if (pv === 0 && dano > 0) a.push("Dano com 0 PV: uma falha na salvaguarda contra a morte (duas em acerto crítico).");
  if (concentracao) a.push(dano - temp >= pv ? `Concentração em ${concentracao} encerrada (0 PV).` : `Concentração em ${concentracao}: teste de Constituição CD ${cdDeConcentracao(dano)}.`);
  return a;
}
