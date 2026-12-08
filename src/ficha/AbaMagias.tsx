// Aba "Magias": atributo/CD/ataque, concentração, espaços de todos os círculos no bloco Conjuração, magias por círculo e as concedidas por outras fontes.
import { Search } from "lucide-react";
import { useAbrirConsulta } from "../compendio/ConsultaCarta";
import { useState } from "react";
import { avisarSucesso } from "../ui/aviso";
import { concentrarEm, encerrarConcentracao } from "./acoesDeClasse";
import { pedeConcentracao } from "./conjurar";
import { comEstado, somaTemporaria } from "./estadoJogo";
import { Favorito } from "./Favorito";
import { conjuracaoDaFicha, LinhaMagia, ResumoDeConjuracao, Usos } from "./magiasUI";
import { naOrdemDosFavoritos, OrdemDosFavoritos } from "./OrdemDosFavoritos";
import type { MagiaDaFicha } from "./regrasFicha";
import type { PropsAba } from "./tipos";

type Filtro = "todas" | "favoritas" | "preparadas" | "truques" | "rituais";
const FILTROS: [Filtro, string][] = [["todas", "Todas"], ["favoritas", "Favoritas"], ["preparadas", "Preparadas"], ["truques", "Truques"], ["rituais", "Rituais"]];

export function AbaMagias({ podeConceder = false, ...p }: PropsAba & { podeConceder?: boolean }) {
  const { draft, estado, onChange, onOpenContent } = p;
  const consultar = useAbrirConsulta(onOpenContent);
  const [filtro, setFiltro] = useState<Filtro>("todas"), [busca, setBusca] = useState(""), [buscando, setBuscando] = useState(false), [ordenando, setOrdenando] = useState(false);
  const { magias, fontes, espacos } = conjuracaoDaFicha(p);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const preparada = (m: MagiaDaFicha) => m.magia.level === 0 || !!m.concedida || /preparada|conhecida|concedida|raça/.test(m.origem);
  const visiveis = magias.filter(m => (!termo || m.magia.name.toLocaleLowerCase("pt-BR").includes(termo))
    && (filtro === "todas" || (filtro === "favoritas" ? estado.favoritos.includes(`magia:${m.chave}`) : filtro === "truques" ? m.magia.level === 0 : filtro === "rituais" ? !!m.magia.ritual : preparada(m))));
  const cartao = (m: MagiaDaFicha) => <LinhaMagia key={m.chave} {...p} item={m} favorito={<Favorito {...p} chave={`magia:${m.chave}`} nome={m.magia.name}/>}
    onAbrir={() => consultar({ kind: "magia", ref: m.magia.id, title: m.magia.name })} onRemover={podeConceder && m.concedida ? () => onChange(comEstado(draft, { concedidos: estado.concedidos.filter(c => c.id !== m.chave) })) : undefined}/>;
  const favoritas = naOrdemDosFavoritos(visiveis.filter(m => estado.favoritos.includes(`magia:${m.chave}`)).map(m => ({ chave: `magia:${m.chave}`, nome: m.magia.name, m })), estado.favoritos);
  const outras = visiveis.filter(m => !estado.favoritos.includes(`magia:${m.chave}`));
  const proprias = outras.filter(m => !m.concedida), concedidas = outras.filter(m => m.concedida);
  const circulos = [...new Set(proprias.map(m => m.magia.level))].sort((a, b) => a - b);
  const linhasDeEspacos = (pacto: boolean) => { const lista = espacos.filter(e => e.pacto === pacto); return lista.length > 0 && <div className="mag-espacos" role="group" aria-label={pacto ? "Magia de Pacto" : "Espaços de magia"}>
    <h3>{pacto ? "Magia de Pacto" : "Espaços de magia"}</h3>{lista.map(e => <div key={e.id} className="mag-espaco"><span>{e.circulo}º círculo</span><Usos {...p} id={e.id}/></div>)}</div>; };
  const comConcentracao = magias.filter(pedeConcentracao).map(m => m.magia.name);
  const concentrar = (nome: string) => { const r = concentrarEm(draft, nome); onChange(r.draft); avisarSucesso(r.encerrou ? `Concentrando em ${nome}. ${r.encerrou} foi encerrada.` : `Concentrando em ${nome}.`); };

  return <div className="ficha-pilha">
    <div className="hab-topo-aba"><h2>Magias</h2>
      <button type="button" className="ficha-acao-discreta" aria-label="Pesquisar magias" aria-expanded={buscando} onClick={() => { setBuscando(b => !b); setBusca(""); }}><Search size={15} aria-hidden="true"/></button></div>
    {buscando && <input type="search" className="ficha-busca" aria-label="Pesquisar nas magias" placeholder="Nome da magia" value={busca} onChange={e => setBusca(e.target.value)}/>}
    <div className="ficha-filtro-acao" role="group" aria-label="Filtrar magias">{FILTROS.map(([v, r]) => <button key={v} type="button" className={filtro === v ? "ativo" : ""} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>

    {(fontes.length > 0 || espacos.length > 0 || comConcentracao.length > 0 || estado.concentracao) && <section className="ficha-bloco" aria-label="Conjuração">
      <h2>Conjuração</h2>
      <ResumoDeConjuracao fontes={fontes} ataqueTemp={somaTemporaria(estado, "attacks")}/>
      {linhasDeEspacos(false)}
      {linhasDeEspacos(true)}
      {estado.concentracao && <div className="ficha-recurso" aria-label="Concentração"><span>Concentrando em <strong>{estado.concentracao}</strong></span>
        <button type="button" className="btn-secondary" onClick={() => onChange(encerrarConcentracao(draft))}>Encerrar</button></div>}
      {comConcentracao.length > 0 && <details className="mag-manual"><summary>Concentração manual</summary>
        <select aria-label="Concentrar em" value="" onChange={e => { if (e.target.value) concentrar(e.target.value); }}>
          <option value="">Concentrar em...</option>{comConcentracao.filter(m => m !== estado.concentracao).map(m => <option key={m}>{m}</option>)}</select></details>}
    </section>}

    {favoritas.length > 0 && <section className="ficha-bloco ficha-favoritos" aria-label="Magias favoritas">
      <h2>Favoritas {favoritas.length > 1 && <button type="button" className="ficha-link" aria-pressed={ordenando} onClick={() => setOrdenando(v => !v)}>{ordenando ? "Concluir" : "Ordenar"}</button>}</h2>
      {ordenando ? <OrdemDosFavoritos {...p} itens={favoritas}/> : <ul className="hab-lista">{favoritas.map(f => cartao(f.m))}</ul>}
    </section>}

    {circulos.map(n => { const titulo = n === 0 ? "Truques" : `Magias de ${n}º círculo`, lista = proprias.filter(m => m.magia.level === n);
      return <section key={n} className="ficha-bloco" aria-label={titulo}>
        <div className="mag-cabeca"><h2>{n === 0 ? "Truques" : `${n}º círculo`}</h2>
          {n === 0 && <small className="muted">Uso ilimitado</small>}</div>
        <ul className="hab-lista">{lista.map(cartao)}</ul>
      </section>; })}
    {concedidas.length > 0 && <section className="ficha-bloco" aria-label="Magias de outras fontes"><h2>De outras fontes</h2><ul className="hab-lista">{concedidas.map(cartao)}</ul></section>}
    {visiveis.length === 0 && <p className="muted" role="status">{magias.length === 0 ? "Nenhuma magia escolhida. Use Editar personagem para escolher." : "Nenhuma magia neste filtro."}</p>}
  </div>;
}
