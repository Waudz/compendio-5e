// Página de referência visual do app: mostra, com dados fictícios, os componentes compartilhados (cartão, olho, fatos, seção, botões).
// Conferir aqui uma vez vale para todas as telas que usam o mesmo componente. Só o mestre chega até ela (Perfil > Aplicativo).
import { Carta } from "./compendio/Carta";
import { CorpoDePessoa, type PessoaVista } from "./compendio/CorpoDePessoa";
import { IndicadorDeOlho } from "./compendio/IndicadorDeOlho";
import { CartoesCategoria } from "./compendio/ComponentesCategoria";
import { detalheDeFicha, detalheDeNpc, ROTULO_PESSOA } from "./compendio/camposDePessoa";
import type { LinhaCompendio } from "./compendio/consulta";
import { RetratoQuadrado } from "./RetratoCombate";
import { Pencil } from "lucide-react";

const linha = (id: string, title: string, category: "npc" | "character", subtitle: string, extra: Partial<LinhaCompendio> = {}): LinhaCompendio =>
  ({ id, title, category, subtitle, body: "", spec: { kind: category === "npc" ? "registro" : "identidade", ref: id }, ...extra });
const LINHAS: LinhaCompendio[] = [
  linha("demo-1", "Mirela Teste", "npc", detalheDeNpc({ occupation: "Curandeira", race: "Meio-elfa" }), { alcunha: "A Herbolária" }),
  linha("demo-2", "Teodoro Exemplo", "character", detalheDeFicha({ raca: "Humano", classe: "Mago", nivel: 3 }), { meu: true, rodape: "Meu personagem" }),
  linha("demo-3", "Bruna Modelo", "npc", detalheDeNpc({ occupation: "Ferreira", race: "Anã" }), { selos: ["comerciante"] }),
  linha("demo-4", "Gato Fictício", "npc", detalheDeNpc({ occupation: "Companheiro", race: "Felino" }), { selos: ["companheiro"], morto: true }),
];
const PESSOA: PessoaVista = {
  companheiro: true,
  fatos: [
    { k: "race", rotulo: ROTULO_PESSOA.race, valor: <>Meio-elfa <IndicadorDeOlho escondido={false}/></> },
    { k: "occupation", rotulo: ROTULO_PESSOA.occupation, valor: <>Curandeira <IndicadorDeOlho escondido={false}/></> },
    { k: "birthplace", rotulo: ROTULO_PESSOA.birthplace, valor: <>Vale Fictício <IndicadorDeOlho escondido/></> },
  ],
  secoes: [
    { k: "description", rotulo: ROTULO_PESSOA.description, marca: <IndicadorDeOlho escondido={false}/>, conteudo: <p className="cd-texto">Uma curandeira de voz mansa, sempre com ervas nos bolsos.</p> },
    { k: "history", rotulo: ROTULO_PESSOA.history, marca: <IndicadorDeOlho escondido/>, conteudo: <p className="cd-texto">Cresceu entre as ervas do vale e aprendeu a curar com a avó.</p> },
  ],
};
const noop = () => {};

export function PaginaDeComponentes() {
  return <div className="content cd-page" data-testid="pagina-componentes">
    <h1>Componentes do app</h1>
    <p className="muted">Dados fictícios. Cada bloco é o componente real: o que muda aqui muda em todas as telas.</p>

    <section aria-label="Botões"><h2>Botões</h2>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><button type="button" className="btn-primary">Principal</button><button type="button" className="btn-secondary">Secundário</button>
        <button type="button" className="btn-secondary danger">Perigoso</button><button type="button" className="btn-link">Link</button>
        <button type="button" className="ficha-botao"><Pencil size={13} aria-hidden="true"/> Editar</button></div>
    </section>

    <section aria-label="Olho por campo"><h2>Olho por campo</h2>
      <p>Visível aos jogadores <IndicadorDeOlho escondido={false}/> · Oculto dos jogadores <IndicadorDeOlho escondido/></p>
    </section>

    <section aria-label="Página de pessoa"><h2>Página de pessoa (cabeçalho, fatos e seções)</h2>
      <Carta trilha="Personagens / NPC" nome="Mirela Teste" alcunha="A Herbolária" linha="Curandeira"
        imagem={<RetratoQuadrado tipo="personagem" tamanho={128}/>}
        acoes={<button type="button" className="ficha-botao"><Pencil size={13} aria-hidden="true"/> Editar</button>}>
        <CorpoDePessoa pessoa={PESSOA}/>
      </Carta>
    </section>

    <section aria-label="Cartões de pessoa"><h2>Cartão de pessoa: lista e grade</h2>
      <CartoesCategoria rows={LINHAS} view="lista" onOpen={noop} listLabel="Lista de exemplo" padraoPersonagem enxuto/>
      <CartoesCategoria rows={LINHAS} view="grade" onOpen={noop} listLabel="Grade de exemplo" padraoPersonagem enxuto/>
    </section>
  </div>;
}
