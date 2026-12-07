// Uma falha ao desenhar uma página não pode derrubar o app nem esconder a causa.
// Cada publicação troca os nomes dos arquivos no GitHub Pages: uma aba aberta antes dela não acha mais o arquivo antigo de uma tela
// que ainda não tinha sido aberta (a ficha completa, por exemplo). Nesse caso recarregamos sozinhos, uma vez; nos demais, a mensagem
// do erro fica visível para ser enviada a quem corrige. Os dados salvos não são tocados.
import { Component, type ReactNode } from "react";
import { falhaDeCarga } from "./EditorLazy";

const MARCA = "compendio5e:recarga-por-atualizacao";
/** Só recarrega se a última recarga automática não foi agora há pouco (evita laço sem conexão). */
export function podeRecarregar(agora = Date.now()): boolean {
  try {
    if (agora - Number(sessionStorage.getItem(MARCA) ?? 0) < 60_000) return false;
    sessionStorage.setItem(MARCA, String(agora)); return true;
  } catch { return false; }
}

export class FalhaDePagina extends Component<{ children: ReactNode; recarregar?: () => void }, { erro: unknown }> {
  state = { erro: null as unknown };
  static getDerivedStateFromError(erro: unknown) { return { erro }; }
  recarregar = () => (this.props.recarregar ?? (() => window.location.reload()))();
  componentDidCatch(erro: unknown) {
    console.error("Página:", erro);
    if (falhaDeCarga(erro) && podeRecarregar()) this.recarregar();
  }
  render() {
    const { erro } = this.state;
    if (!erro) return this.props.children;
    return <div className="content"><div className="notice err" role="alert">
      <p>{falhaDeCarga(erro) ? "O aplicativo foi atualizado ou a conexão falhou. Recarregue para abrir esta página." : "Não foi possível mostrar esta página. Os dados salvos continuam intactos."}</p>
      {!falhaDeCarga(erro) && <p className="muted">Detalhe: {String((erro as Error)?.message ?? erro).slice(0, 300)}</p>}
      <div className="row"><button type="button" className="btn-primary" onClick={this.recarregar}>Recarregar o aplicativo</button>
        <button type="button" className="btn-secondary" onClick={() => this.setState({ erro: null })}>Tentar de novo</button></div>
    </div></div>;
  }
}
