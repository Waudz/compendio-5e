// Editor rico de páginas (BlockNote 0.57.0, versão fixa). Carregado sob demanda (import dinâmico) pelo Diário e pelo Planejamento.
// Formato guardado: o array de blocos do BlockNote em `notes.content` (jsonb). O servidor (migração 0005) valida o formato e deriva o texto de busca.
// Imagem, vídeo, áudio e arquivo ficam FORA: o contrato da 0005 só aceita mídia em `storage:campaign-assets/...`, ainda sem upload no editor.
import { BlockNoteSchema, defaultBlockSpecs } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import { pt } from "@blocknote/core/locales";
import { LinkToolbar, LinkToolbarController, SuggestionMenuController, useCreateBlockNote } from "@blocknote/react";
import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { useAbrirEmAba } from "./abrirEmAba";
import type { Citavel } from "./compendio/referencias";
import { normalizar } from "./catalogue/nucleo/busca";
import type { BlocoTexto } from "./inicio";
import { blocosComCitacoes, blocosComMarcacao, idDaCitacao, PREFIXO_CITACAO } from "./compendio/textoRico";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { image, video, audio, file, ...permitidos } = defaultBlockSpecs;
const schema = BlockNoteSchema.create({ blockSpecs: permitidos });

export type PageEditorProps = {
  /** Conteúdo inicial (lido uma vez; para trocar de registro, remonte com `key`). */
  inicial: BlocoTexto[];
  /** Chamado a cada alteração com o documento completo. */
  onChange?: (blocos: BlocoTexto[]) => void;
  editavel?: boolean;
  rotulo?: string;
  /** Coloca o cursor no editor ao montar (ex.: clicar no texto de um cartão para editar). */
  focar?: boolean;
  /** Registros citáveis ao digitar `@`; `texto` é o que entra no documento (o nome entre colchetes pode ser trocado). */
  citaveis?: Citavel[];
};

/** Sem diferenciar acentos nem caixa; quem começa pelo termo vem primeiro. */
const procurar = (citaveis: Citavel[], busca: string) => { const t = normalizar(busca); return citaveis.map(r => ({ r, i: normalizar(r.titulo).indexOf(t) })).filter(x => x.i >= 0).sort((a, b) => Number(a.i > 0) - Number(b.i > 0)).slice(0, 8).map(x => x.r); };

export default function PageEditor({ inicial, onChange, editavel = true, rotulo = "Conteúdo da página", focar = false, citaveis }: PageEditorProps) {
  const nav = useAbrirEmAba(), contexto = useRef({ nav, citaveis }); contexto.current = { nav, citaveis };
  /** Clique numa citação abre a consulta (nunca o endereço interno); quem não está entre os citáveis não abre nada. Outras ligações abrem em nova aba. */
  // No toque (celular) o editor não chama o tratamento de ligações: o clique do próprio contêiner o chama, sem repetir o que o editor já tratou.
  const ultimaLigacao = useRef(0);
  const aoClicarLigacao = (e: MouseEvent) => {
    ultimaLigacao.current = Date.now();
    const href = (e.target as HTMLElement).closest?.("a")?.getAttribute("href");
    if (!href) return false;
    e.preventDefault();
    if (!href.startsWith(PREFIXO_CITACAO)) { window.open(href, "_blank", "noopener,noreferrer"); return true; }
    const { nav, citaveis } = contexto.current, alvo = citaveis?.find(c => c.id === href.slice(PREFIXO_CITACAO.length));
    if (alvo && !nav.aoClicar(e as never, alvo.spec)) nav.navegar(alvo.spec);
    return true;
  };
  const aoClicarNoContainer = (e: ReactMouseEvent) => {
    const href = (e.target as HTMLElement).closest?.("a")?.getAttribute("href");
    if (!href?.startsWith(PREFIXO_CITACAO)) return;
    e.preventDefault();   // o endereço da citação é fictício: o navegador nunca deve abri-lo (nova aba)
    if (Date.now() - ultimaLigacao.current > 600) aoClicarLigacao(e.nativeEvent);
  };
  // Botão direito num nome citado: o mesmo menu dos registros ("Abrir", "Abrir no painel lateral"/"em nova aba")
  const aoMenuNoContainer = (e: ReactMouseEvent) => {
    const href = (e.target as HTMLElement).closest?.("a")?.getAttribute("href");
    if (!href?.startsWith(PREFIXO_CITACAO)) return;
    const alvo = citaveis?.find(c => c.id === href.slice(PREFIXO_CITACAO.length));
    e.preventDefault();
    if (alvo) nav.menuNoPonto(e.clientX, e.clientY, alvo.spec);
  };
  const editor = useCreateBlockNote({ links: { onClick: aoClicarLigacao, HTMLAttributes: { spellcheck: "false" } }, schema, dictionary: pt, domAttributes: { editor: { "aria-label": rotulo } }, initialContent: inicial.length ? (blocosComCitacoes(inicial) as never) : undefined, ...(focar && { autofocus: "end" as const }) });
  const cb = useRef(onChange); useEffect(() => { cb.current = onChange; }, [onChange]);
  return <div className="page-editor" role="group" aria-label={rotulo} onClick={aoClicarNoContainer} onContextMenu={aoMenuNoContainer}>
    <BlockNoteView editor={editor as never} theme="dark" editable={editavel} linkToolbar={false} onChange={() => cb.current?.(blocosComMarcacao(editor.document as unknown as BlocoTexto[]))}>
      <LinkToolbarController linkToolbar={p => (p.url.startsWith(PREFIXO_CITACAO) ? null : <LinkToolbar {...p}/>)}/>
      {editavel && citaveis && <SuggestionMenuController triggerCharacter="@" getItems={async (busca) => procurar(citaveis, busca)
        .map(r => ({ title: r.titulo, subtext: r.detalhe, onItemClick: () => editor.insertInlineContent([{ type: "link", href: PREFIXO_CITACAO + idDaCitacao(r.id), content: r.titulo }, " "] as never) }))}/>}
    </BlockNoteView>
  </div>;
}
