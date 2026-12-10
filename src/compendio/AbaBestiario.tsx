/** Aba Bestiário da ficha de criatura (só o mestre chega aqui): a narrativa da campanha, o que os jogadores sabem e, sem
 *  página própria, os dados de apoio do catálogo. O catálogo não traz descrição narrativa: nada é inventado nem copiado das regras. */
import type { TabSpec } from '../workspace';
import { rotuloAmbiente } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import { useAcoesDoRegistro } from './acoesDoRegistro';
import type { Conhecimento } from './conhecimento';
import { useDefinicao } from './definicoes';
import { FonteDoMonstro } from './DetalheMonstro';
import { RegistroCompendioPagina } from './Paginas';
import { deBlocos } from '../registros';

export function AbaBestiario({ definitionId, registro, onOpenContent }: { definitionId: string; registro?: Conhecimento; onOpenContent: (s: TabSpec) => void }) {
  const definicao = useDefinicao('monster', definitionId);
  const monstro = definicao?.kind === 'monster' ? definicao.monstro : undefined;
  const { acoesDe, janelas, falha } = useAcoesDoRegistro(onOpenContent);
  const acoes = acoesDe({ titulo: registro?.title ?? monstro?.nome ?? '', criatura: definitionId });
  const executar = (rotulo: string) => acoes.find(a => a.rotulo === rotulo)?.acao();
  const semTexto = !registro || !deBlocos(registro.description ?? []).trim();
  const apoio = <>
    {semTexto && <p className="muted">Sem descrição narrativa. O catálogo não traz esse texto; use Editar para escrever o da sua campanha.</p>}
    {/* com página na campanha, ambientes e fonte ficam só na aba Ficha, sem repetir */}
    {!registro && !!monstro?.ambientes.length && <section aria-label="Ambientes"><h2>Ambientes</h2><p>{monstro.ambientes.map(rotuloAmbiente).join(', ')}</p></section>}
    {!registro && monstro && <FonteDoMonstro monstro={monstro} personalizado={definicao?.kind === 'monster' && !!definicao.campanha}/>}
  </>;
  // a janela fica fora das duas formas da aba: criar o registro troca uma pela outra sem fechá-la
  return <>{registro ? <div className="ficha-embutida"><RegistroCompendioPagina id={registro.id} onOpenContent={onOpenContent} semFicha complemento={apoio}/></div> : <section className="ficha-bloco aba-bestiario" aria-label="Bestiário">
    <p className="cd-nivel"><span>Conhecimento dos jogadores: Desconhecido</span>
      <button type="button" className="btn-link" disabled={!acoes.length} onClick={() => executar('Gerenciar conhecimento')}>Gerenciar conhecimento</button></p>
    <div className="row"><button type="button" className="btn-secondary" disabled={!acoes.length} onClick={() => executar('Editar')}>Escrever descrição e rumor</button></div>
    {apoio}
  </section>}
  {falha && <p role="alert" className="notice err">{falha}</p>}
  {janelas}</>;
}
