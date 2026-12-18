import { SoVoce } from '../ui/Visibilidade';

/** Na página, só o que está oculto ganha marca ("Só você"); o que os jogadores veem fica sem nada. */
export function IndicadorDeOlho({ escondido }: { escondido: boolean }) {
  return escondido ? <SoVoce/> : null;
}
