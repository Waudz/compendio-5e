/** Indicador de salvamento de largura fixa: a troca de texto nunca desloca os botões ao redor. */
import './ui.css';

export function EstadoDeSalvamento({ salvando, sujo, erro, className }: { salvando?: boolean; sujo: boolean; erro?: boolean; className?: string }) {
  const texto = salvando ? 'Salvando…' : erro ? 'Erro ao salvar' : sujo ? 'Alterações não salvas' : 'Salvo';
  return <span role="status" className={'estado-salvamento muted' + (className ? ` ${className}` : '')}>{texto}</span>;
}
