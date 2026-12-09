// Ponto único de acesso à distribuição de tesouro do encontro: criaturas, tesouro geral, recipientes preparados e vinculados usam a mesma janela.
// Distribuir não exige combate nem coleta prévia: se o encontro ainda não tem estado atual, ele é criado (sem iniciar nada) ao pedir.
import { useState, type ReactNode } from "react";
import type { Encontro } from "./combate";
import { garantirAtual } from "./estadoEncontro";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import { podeDistribuirLoot, ROTULO_MOEDA, type LinhaLoot } from "./loot";
import { chaveDaOrigem, nomeDaOrigem } from "./tesouroDoEncontro";
import { useEntregaDeLoot, type ColetaDoEncontro } from "./compendio/lootDeDescobertas";
import { Modal } from "./ui/Modal";

export function useDistribuicaoDoEncontro({ enc, salvar, coleta, linhasVinculadas, aoConcluir }: { enc: Encontro; salvar: (e: Encontro) => void; coleta?: ColetaDoEncontro; linhasVinculadas: readonly LinhaLoot[]; aoConcluir?: () => void }):
  { pedir?: (chaves: readonly string[]) => void; janela: ReactNode; disponiveis: LinhaLoot[] } {
  const entrega = useEntregaDeLoot(coleta), [pedido, setPedido] = useState<readonly string[]>();
  const disponiveis = [...(enc.atual?.loot ?? []), ...linhasVinculadas].filter(l => podeDistribuirLoot(enc, l));
  const fechar = () => setPedido(undefined);
  const pedir = coleta && entrega ? (chaves: readonly string[]) => { if (!enc.atual) salvar(garantirAtual(enc)); setPedido(chaves); } : undefined;
  const linhas = pedido ? disponiveis.filter(l => pedido.includes(chaveDaOrigem(l))) : [];
  const janela = !pedido || !enc.atual || !coleta || !entrega ? null
    : linhas.length
      ? <JanelaDistribuicao key={pedido.join()} encontroId={enc.id} linhas={linhas} nomeDe={l => (l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome)} origemDe={l => nomeDaOrigem(enc, l)}
        subtitulo={`Recompensas de ${enc.nome}`} coleta={coleta} onFechar={fechar} onConcluido={() => { fechar(); aoConcluir?.(); }}/>
      : <Modal titulo="Distribuir tesouro" onFechar={fechar} sistema="sistema-dnd"><p className="muted" role="status">Não há nada para distribuir agora: a origem está vazia, já foi distribuída ou depende de um teste de obtenção.</p></Modal>;
  return { pedir, janela, disponiveis };
}
