import { Eye, EyeOff } from 'lucide-react';

/** O olho por campo: mostra ao mestre se um dado está visível ou oculto para os jogadores. Único para todos os tipos de registro. */
export function IndicadorDeOlho({ escondido }: { escondido: boolean }) {
  const texto = escondido ? 'Oculto dos jogadores' : 'Visível aos jogadores';
  return <span className="cd-eye" role="img" aria-label={texto} title={texto}>{escondido ? <EyeOff size={14}/> : <Eye size={14}/>}</span>;
}
