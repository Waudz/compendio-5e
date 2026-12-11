import { lazy, Suspense, type ReactNode } from "react";
import { PedidoDeRegistro } from "../ui/pedidoDeRegistro";
import { Carregando } from "../ui/Carregando";
import type { TabSpec } from "../workspace";
import { ehCelular } from "../ui/celular";
import { useConhecimento } from "./conhecimento";
import { categoriaDoRegistro } from "./navegacao";

const Categoria = lazy(() => import("../Compendio").then(m => ({ default: m.CategoriaCompendio })));
const Personagens = lazy(() => import("../Personagens").then(m => ({ default: m.PersonagensPanel })));
const COM_EXPLORADOR = ["personagens", "locais", "organizacoes", "descobertas"];

export function RegistroNoExplorador({ spec, onOpenContent, pagina }: { spec: TabSpec; onOpenContent: (s: TabSpec) => void; /** A página sozinha: Bestiário e registros que o explorador não lista. */ pagina: ReactNode }) {
  const { items } = useConhecimento();
  const registro = spec.kind === "identidade" ? undefined : items.find(e => e.id === spec.ref);
  const explorador = spec.kind === "identidade" ? "personagens" : registro && categoriaDoRegistro(registro.category);
  // no celular não há explorador lateral: a página é a própria consulta, e Voltar leva à tela de origem
  if (ehCelular() || !explorador || !COM_EXPLORADOR.includes(explorador)) return <>{pagina}</>;
  return <PedidoDeRegistro.Provider value={{ explorador, spec }}>
    <Suspense fallback={<Carregando/>}>
      {explorador === "personagens" ? <Personagens onOpenContent={onOpenContent}/> : <Categoria id={explorador} onOpenContent={onOpenContent}/>}
    </Suspense>
  </PedidoDeRegistro.Provider>;
}
