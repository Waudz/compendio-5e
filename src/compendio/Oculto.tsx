import { EyeOff } from "lucide-react";

/** Marca discreta de informação que os jogadores ainda não veem. Público não leva marca nenhuma. */
export const Oculto = () => <span className="marca-oculta" role="img" aria-label="Oculto dos jogadores" title="Oculto dos jogadores"><EyeOff size={12} aria-hidden="true"/></span>;
