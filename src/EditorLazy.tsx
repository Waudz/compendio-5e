// Carrega o editor rico sob demanda (o app inicial não paga o custo do BlockNote) com estados de carregamento e de falha.
// Cada publicação troca os nomes dos arquivos no GitHub Pages: uma aba aberta antes dela não acha mais o arquivo antigo do editor.
// Por isso o editor é buscado em segundo plano logo depois que o app abre, cada nova tentativa faz um import novo (o React guarda o
// erro do anterior) e a falha oferece recarregar. Sem editor, nada é alterado: o formulário só muda o texto quando o editor avisa.
import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from "react";
import type { PageEditorProps } from "./PageEditor";

type Carregar = () => Promise<{ default: ComponentType<PageEditorProps> }>;
const carregarEditor: Carregar = () => import("./PageEditor");
// uma só instância para todos os editores; só é trocada depois de uma falha
let Padrao = lazy(carregarEditor);
let preCarregado = false;
/** Traz o editor para a memória enquanto a versão publicada ainda é a desta aba. */
export function preCarregarEditor(atraso = 4000) {
  if (preCarregado || typeof window === "undefined" || import.meta.env.MODE === "test") return;
  preCarregado = true;
  window.setTimeout(() => { carregarEditor().catch(() => { preCarregado = false; }); }, atraso);
}
export const falhaDeCarga = (e: unknown) => /dynamically imported module|Importing a module|preload CSS|Loading chunk|Failed to fetch/i.test(String((e as Error)?.message ?? e));

class Falha extends Component<{ children: ReactNode; tentar: () => void }, { erro: unknown }> {
  state = { erro: null as unknown };
  static getDerivedStateFromError(erro: unknown) { return { erro }; }
  componentDidCatch(erro: unknown) { console.error("Editor:", erro); }
  render() {
    if (!this.state.erro) return this.props.children;
    const tentar = () => { this.props.tentar(); this.setState({ erro: null }); };
    return <div className="notice err" role="alert">
      {falhaDeCarga(this.state.erro)
        ? "Não foi possível carregar o editor: a conexão falhou ou o aplicativo foi atualizado. O texto salvo continua intacto. "
        : "O editor não conseguiu abrir este texto. O conteúdo salvo continua intacto. "}
      <button type="button" className="btn-link" onClick={tentar}>Tentar de novo</button>{" · "}
      <button type="button" className="btn-link" onClick={() => window.location.reload()}>Recarregar o aplicativo</button>
    </div>;
  }
}

export function EditorLazy({ carregar = carregarEditor, ...p }: PageEditorProps & { carregar?: Carregar }) {
  const [Editor, setEditor] = useState(() => (carregar === carregarEditor ? Padrao : lazy(carregar)));
  return <Falha tentar={() => { const novo = lazy(carregar); if (carregar === carregarEditor) Padrao = novo; setEditor(() => novo); }}><Suspense fallback={<p className="muted" role="status">Carregando o editor…</p>}><Editor {...p}/></Suspense></Falha>;
}
