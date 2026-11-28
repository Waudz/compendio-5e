/** Filtro do mestre pelo que os jogadores conhecem na campanha ativa. Combina com pesquisa, ordem e categoria. */
export type FiltroDeConhecimento = 'todos' | 'conhecidos' | 'desconhecidos';

/** Um aventureiro é sempre conhecido pela mesa; um registro do Compêndio, só quando está visível aos jogadores. */
export const passaNoConhecimento = (filtro: FiltroDeConhecimento, entry: { visible: boolean } | undefined, categoria?: string) =>
  filtro === 'todos' || (categoria === 'character' || !!entry?.visible) === (filtro === 'conhecidos');

export function FiltroConhecimento({ value, onChange, descobertas }: { value: FiltroDeConhecimento; onChange: (v: FiltroDeConhecimento) => void; descobertas?: boolean }) {
  return <label className="cd-filtro-conhecimento"><span className="sr-only">Filtrar por conhecimento dos jogadores</span>
    <select value={value} onChange={e => onChange(e.target.value as FiltroDeConhecimento)}>
      <option value="todos">{descobertas ? 'Descobertas e não descobertas' : 'Conhecidos e desconhecidos'}</option>
      <option value="conhecidos">{descobertas ? 'Descobertas' : 'Conhecidos'}</option>
      <option value="desconhecidos">{descobertas ? 'Não descobertas' : 'Desconhecidos'}</option>
    </select></label>;
}
