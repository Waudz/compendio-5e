/** Filtro do mestre pelo que os jogadores conhecem na campanha ativa. Combina com pesquisa, ordem e categoria. */
import type { FiltroDeEscolha } from "../ui/BarraDeFiltros";
export type FiltroDeConhecimento = 'todos' | 'conhecidos' | 'desconhecidos';

/** Um aventureiro é sempre conhecido pela mesa; um registro do Compêndio, só quando está visível aos jogadores. */
export const passaNoConhecimento = (filtro: FiltroDeConhecimento, entry: { visible: boolean } | undefined, categoria?: string) =>
  filtro === 'todos' || (categoria === 'character' || !!entry?.visible) === (filtro === 'conhecidos');

export function FiltroConhecimento({ value, onChange, descobertas }: { value: FiltroDeConhecimento; onChange: (v: FiltroDeConhecimento) => void; descobertas?: boolean }) {
  return <label className="cd-filtro-conhecimento"><span className="sr-only">Filtrar por conhecimento dos jogadores</span>
    <select value={value} onChange={e => onChange(e.target.value as FiltroDeConhecimento)}>
      <option value="todos">Conhecimento: todos</option>
      <option value="conhecidos">{descobertas ? 'Documentos liberados' : 'Conhecidos'}</option>
      <option value="desconhecidos">{descobertas ? 'Documentos não liberados' : 'Desconhecidos'}</option>
    </select></label>;
}

/** O mesmo filtro de conhecimento na barra única de filtros (Personagens, Locais, Organizações, Documentos, Bestiário, Itens). */
export const filtroDeConhecimento = (valor: FiltroDeConhecimento, aoMudar: (v: FiltroDeConhecimento) => void, descobertas?: boolean): FiltroDeEscolha =>
  ({ id: 'conhecimento', rotulo: descobertas ? 'Liberação' : 'Conhecimento', valor, padrao: 'todos', aoMudar: v => aoMudar(v as FiltroDeConhecimento),
    opcoes: [['todos', 'Todos'], ['conhecidos', descobertas ? 'Documentos liberados' : 'Conhecidos'], ['desconhecidos', descobertas ? 'Documentos não liberados' : 'Desconhecidos']] });
