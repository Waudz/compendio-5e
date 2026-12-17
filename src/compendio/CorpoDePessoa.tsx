/** Corpo único da página de uma pessoa (NPC de registro, aventureiro, personagem que virou NPC, companheiro):
 *  nota de companheiro, fatos e textos nesta ordem. Cada tipo só entrega o modelo; a composição é uma. */
import type { ReactNode } from 'react';
import { FatosCarta, NotaDeCompanheiro, type Fato } from './Carta';

export type SecaoDePessoa = { k: string; rotulo: string; /** Indicador de visibilidade (olho) ao lado do título. */ marca?: ReactNode; conteudo: ReactNode };
export type PessoaVista = { companheiro?: boolean; fatos: Fato[]; secoes: SecaoDePessoa[] };

export function CorpoDePessoa({ pessoa, children }: { pessoa: PessoaVista; children?: ReactNode }) {
  return <>
    {pessoa.companheiro && <NotaDeCompanheiro/>}
    <FatosCarta fatos={pessoa.fatos}/>
    {pessoa.secoes.map(s => <section key={s.k} aria-label={s.rotulo}><h2>{s.rotulo} {s.marca}</h2>{s.conteudo}</section>)}
    {children}
  </>;
}
