/** Seletor de imagem de todos os formulários: quadrado grande e clicável (escolhe ou substitui) com ícones discretos abaixo para
 *  trocar, enquadrar e remover. O nome do arquivo não é exibido. Não envia nada: só avisa a escolha. */
import { Crop, ImagePlus, Trash2, UserRound, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import "./ui.css";

export function SeletorRetrato({ imagem, temImagem, mostrarPrevia, rotulo = "Retrato", icone: Icone = UserRound, rotuloDoArquivo, accept, desabilitado, onArquivo, onEnquadrar, onRemover }: {
  /** Prévia já enquadrada (quando há imagem). */
  imagem?: React.ReactNode;
  temImagem: boolean;
  /** Mostra `imagem` mesmo sem foto própria (uma capa escolhida, por exemplo). */
  mostrarPrevia?: boolean;
  rotulo?: string; icone?: LucideIcon;
  /** Nome acessível do campo de arquivo. */
  rotuloDoArquivo: string;
  accept: string; desabilitado?: boolean;
  onArquivo: (f: File) => void;
  /** Ausente quando a imagem atual não pode ser enquadrada agora. */
  onEnquadrar?: () => void;
  onRemover?: () => void;
}) {
  const arquivo = useRef<HTMLInputElement>(null), nome = rotulo.toLocaleLowerCase("pt-BR");
  return <div className="seletor-retrato">
    <label className={"seletor-retrato-quadro" + (desabilitado ? " desabilitado" : "")} title={temImagem ? `Trocar ${nome}` : `Escolher ${nome}`}>
      <input ref={arquivo} type="file" className="arquivo-invisivel" aria-label={rotuloDoArquivo} accept={accept} disabled={desabilitado}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onArquivo(f); }}/>
      {(temImagem || mostrarPrevia) && imagem ? imagem : <span className="seletor-retrato-vazio"><Icone size={34} aria-hidden="true"/><span aria-hidden="true">{rotulo}</span></span>}
    </label>
    <div className="seletor-retrato-acoes" role="group" aria-label={`Ações: ${nome}`}>
      <button type="button" aria-label={`Trocar ${nome}`} title={`Trocar ${nome}`} disabled={desabilitado} onClick={() => arquivo.current?.click()}><ImagePlus size={16} aria-hidden="true"/></button>
      <button type="button" aria-label="Ajustar enquadramento" title="Ajustar enquadramento" disabled={!temImagem || !onEnquadrar} onClick={onEnquadrar}><Crop size={16} aria-hidden="true"/></button>
      <button type="button" aria-label={`Remover ${nome}`} title={`Remover ${nome}`} disabled={!temImagem || !onRemover} onClick={onRemover}><Trash2 size={16} aria-hidden="true"/></button>
    </div>
  </div>;
}
