// Cartão de recipiente na página do encontro: o mesmo cartão das criaturas (`enc-criatura`), para recipientes preparados e vinculados.
// Imagem ou ícone à esquerda, nome e tipo, reticências à direita e o resumo do tesouro no rodapé; o conteúdo completo fica na consulta.
import type { LucideIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { MarcaDeOrigem } from "./MarcaDeOrigem";
import { RetratoQuadrado } from "./RetratoCombate";
import { MenuDeAcoes, type AcaoDeMenu } from "./ui/MenuDeAcoes";

const noCorpo = (fazer: () => void) => (e: MouseEvent<HTMLElement>) => { if (!(e.target as HTMLElement).closest("button, a, input, label, select, summary, [role=menu]") && e.currentTarget.contains(e.target as Node)) fazer(); };

export function CartaoRecipiente({ nome, tipo, descricao, imagem, icone, imagemNo, resumo, origem, onConsultar, acoes }: {
  nome: string; tipo: string; descricao?: string; imagem?: string | null; icone: LucideIcon; /** Imagem já resolvida (a do dono do recipiente), no lugar de `imagem`. */ imagemNo?: ReactNode;
  resumo: string; /** Chave da origem no modo "Distribuir tesouro". */ origem?: string; onConsultar: () => void; acoes: AcaoDeMenu[];
}) {
  return <li className="enc-criatura enc-recipiente clicavel" aria-label={`Recipiente ${nome}`} onClick={noCorpo(onConsultar)}>
    {origem && <MarcaDeOrigem chave={origem} nome={nome}/>}
    {imagemNo ?? <RetratoQuadrado src={imagem} icone={icone} tamanho={44}/>}
    <div className="enc-criatura-info">
      <button type="button" className="btn-link criatura-ficha" aria-label={`Consultar ${nome}`} onClick={onConsultar}><strong>{nome}</strong></button>
      <small className="muted">{tipo}</small>
    </div>
    <MenuDeAcoes titulo={nome} rotulo={`Ações de ${nome}`} acoes={acoes}/>
    {descricao && <small className="muted rec-descricao enc-previa">{descricao}</small>}
    <div className="enc-loot-origem">
      <small className="enc-tesouro-resumo">{resumo}</small>
    </div>
  </li>;
}
