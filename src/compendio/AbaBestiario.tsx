/** Aba Identidade da ficha de criatura (só o mestre chega aqui): a narrativa da campanha, o que os jogadores sabem e, sem
 *  página própria, os dados de apoio do catálogo. O catálogo não traz descrição narrativa: nada é inventado nem copiado das regras. */
import { useEffect, useState } from 'react';
import { carregarNarrativa, type Narrativa } from '../catalogue/sistemas/dnd5e-2014/narrativas';
import type { TabSpec } from '../workspace';
import { rotuloAmbiente } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import type { Conhecimento } from './conhecimento';
import { useDefinicao } from './definicoes';
import { FonteDoMonstro } from './DetalheMonstro';
import { RegistroCompendioPagina } from './Paginas';
import { deBlocos } from '../registros';

export function AbaBestiario({ definitionId, registro, onOpenContent }: { definitionId: string; registro?: Conhecimento; onOpenContent: (s: TabSpec) => void }) {
  const definicao = useDefinicao('monster', definitionId);
  const monstro = definicao?.kind === 'monster' ? definicao.monstro : undefined;
  const [narrativa, setNarrativa] = useState<Narrativa>();
  useEffect(() => { let vivo = true; void carregarNarrativa(definitionId).then(n => { if (vivo) setNarrativa(n); }, () => {}); return () => { vivo = false; }; }, [definitionId]);
  const semTextoDoMestre = !registro || !deBlocos(registro.description ?? []).trim();
  // o texto do mestre prevalece; sem ele, vale o editorial, o mesmo que o jogador vê.
  // Habitat, comportamento e alimentação escritos no registro já aparecem na própria página do registro: aqui só entra o editorial do que falta (sem repetir)
  const editorial = [...(semTextoDoMestre ? [['Descrição', narrativa?.descricao]] : []), ['Habitat', registro?.fields?.habitat ? undefined : narrativa?.habitat], ['Comportamento', registro?.fields?.behavior ? undefined : narrativa?.comportamento], ['Alimentação', registro?.fields?.diet ? undefined : narrativa?.alimentacao], ['Sociedade', registro?.fields?.society ? undefined : narrativa?.sociedade], ['Origem e história', registro?.fields?.history || narrativa?.origem]].filter(([, v]) => v) as [string, string][];
  const semTexto = semTextoDoMestre && !editorial.length && !Object.values(registro?.fields ?? {}).some(v => v.trim());
  const apoio = <>
    {editorial.map(([t, v]) => <section key={t} aria-label={t}><h2>{t}</h2><p>{v}</p></section>)}
    {semTexto && <p className="muted">Sem descrição narrativa. O catálogo não traz esse texto; use Editar para escrever o da sua campanha.</p>}
    {/* com página na campanha, ambientes e fonte ficam só na aba Ficha, sem repetir */}
    {!registro && !!monstro?.ambientes.length && <section aria-label="Ambientes"><h2>Ambientes</h2><p>{monstro.ambientes.map(rotuloAmbiente).join(', ')}</p></section>}
    {!registro && monstro && <FonteDoMonstro monstro={monstro} personalizado={definicao?.kind === 'monster' && !!definicao.campanha}/>}
  </>;
  // a janela fica fora das duas formas da aba: criar o registro troca uma pela outra sem fechá-la
  return <>{registro ? <div className="ficha-embutida"><RegistroCompendioPagina id={registro.id} onOpenContent={onOpenContent} semFicha complemento={apoio}/></div> : <section className="ficha-bloco aba-bestiario" aria-label="Identidade">
    {apoio}
  </section>}</>;
}
