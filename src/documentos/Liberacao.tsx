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

/** Selo de "os jogadores veem ou não": mesmo desenho na lista e na página. */
export const SeloDeVisibilidade = ({ visivel, texto }: { visivel: boolean; texto: string }) => <span className={'selo-ver ' + (visivel ? 'sim' : 'nao')}>
  {visivel ? <Eye size={12} aria-hidden="true"/> : <EyeOff size={12} aria-hidden="true"/>} <span>{texto}</span></span>;

export const EstadoDaLiberacao = ({ liberado, acao }: { liberado: boolean; acao?: AcaoDeMenu }) => <p className="cd-nivel cd-liberacao">
  <SeloDeVisibilidade visivel={liberado} texto={liberado ? 'Liberado' : 'Não liberado'}/>
  <small className="muted">{liberado ? 'Os jogadores veem este documento.' : 'Só você vê este documento.'}</small>
  {acao && <button type="button" className="btn-secondary" onClick={acao.acao}><acao.icone size={14} aria-hidden="true"/> {acao.rotulo}</button>}</p>;
