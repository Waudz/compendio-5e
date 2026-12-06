/** A única decisão de acesso de um Documento: Liberado ou Não liberado. Não muda a posse. */
import { Eye, EyeOff } from 'lucide-react';
import { avisarConhecimento, type CodexApi } from '../compendio/conhecimento';
import { avisarSucesso } from '../ui/aviso';
import type { AcaoDeMenu } from '../ui/MenuDeAcoes';

export function acaoDeLiberacao(api: CodexApi | null | undefined, campanha: string, doc: { id: string; visible: boolean }, falhou: (m: string) => void): AcaoDeMenu[] {
  if (!api?.liberarDocumento) return [];
  const liberado = doc.visible;
  return [{ rotulo: liberado ? 'Retirar liberação' : 'Liberar documento', icone: liberado ? EyeOff : Eye, acao: () => {
    falhou('');
    void api.liberarDocumento!(campanha, doc.id, !liberado).then(
      () => { avisarConhecimento(); avisarSucesso(liberado ? 'Documento não liberado.' : 'Documento liberado.'); },
      e => falhou(e instanceof Error ? e.message : 'Não foi possível salvar.'));
  } }];
}

export const EstadoDaLiberacao = ({ liberado }: { liberado: boolean }) => <p className="cd-nivel"><span>{liberado ? 'Liberado' : 'Não liberado'}</span></p>;
