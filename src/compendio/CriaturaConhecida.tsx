/** A criatura como o jogador a conhece: a mesma ficha do Bestiário, só com o que foi liberado e sem controles do mestre. */
import { useMemo, type ReactNode } from 'react';
import { AbasExtrasContext } from '../ficha/abasExtras';
import { AcoesDoRegistroContext } from '../ficha/acoesDoRegistro';
import { TAMANHO_RETRATO_FICHA } from '../ficha/CabecalhoFicha';
import { RetratoQuadrado } from '../RetratoCombate';
import type { Conhecimento } from './conhecimento';
import { criaturaConhecida } from './conhecimentoDaCriatura';
import { FichaMonstro } from './FichaMonstro';
import { ImagemRegistro } from './VisaoRegistro';
import '../ficha/ficha.css';

const SEM_ABAS: never[] = [];
export function CriaturaConhecida({ entry, identidade, memoria }: { entry: Conhecimento; identidade?: ReactNode; memoria: string }) {
  const { monstro, blocos } = useMemo(() => criaturaConhecida(entry), [entry]);
  return <AcoesDoRegistroContext.Provider value={null}><AbasExtrasContext.Provider value={SEM_ABAS}>
    <FichaMonstro monstro={monstro} blocos={blocos} nome={entry.title} personalizado={false} memoria={memoria}
      retrato={entry.imagePath || entry.imageDefinitionId ? <ImagemRegistro entry={entry} tamanho={TAMANHO_RETRATO_FICHA} ampliar/> : <RetratoQuadrado tipo="monstro" tamanho={TAMANHO_RETRATO_FICHA}/>}
      terceira={identidade ? { id: 'identidade', rotulo: 'Identidade', conteudo: identidade } : undefined}/>
  </AbasExtrasContext.Provider></AcoesDoRegistroContext.Provider>;
}
