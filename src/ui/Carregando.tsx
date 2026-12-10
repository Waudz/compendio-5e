/** Estado de carregamento (e de falha) das consultas e páginas: centralizado, com margem e altura reservada, para a janela
 *  não mudar de tamanho quando o conteúdo chega. */
import { LoaderCircle, RotateCw, TriangleAlert } from 'lucide-react';
import './ui.css';

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return <div className="estado-consulta" role="status"><LoaderCircle size={22} aria-hidden="true" className="estado-giro"/><p>{texto}</p></div>;
}

export function FalhaDeConsulta({ texto, onTentar }: { texto: string; onTentar?: () => void }) {
  return <div className="estado-consulta" role="alert"><TriangleAlert size={22} aria-hidden="true"/><p>{texto}</p>
    {onTentar && <button type="button" className="btn-secondary" onClick={onTentar}><RotateCw size={15} aria-hidden="true"/> Tentar de novo</button>}</div>;
}
