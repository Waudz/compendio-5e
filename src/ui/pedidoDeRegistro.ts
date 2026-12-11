/** Um registro nunca tem página isolada: aberto numa aba, ele é o explorador da categoria com o registro selecionado. */
import { createContext } from "react";
import type { TabSpec } from "../workspace";

/** O registro que o explorador deve mostrar ao ser montado por uma página de registro. */
export const PedidoDeRegistro = createContext<{ explorador: string; spec: TabSpec } | null>(null);
/** Dentro de um explorador ou de uma janela de consulta, a página do registro é só o conteúdo. */
export const SoOConteudo = createContext(false);

/** A aba já é a página do registro pedido, mas o explorador dela pode estar mostrando outro (escolhido na lateral). */
export const EVENTO_REVER_REGISTRO = "compendio:rever-registro";
export type DetalheRever = { origem: string; ref: string };
