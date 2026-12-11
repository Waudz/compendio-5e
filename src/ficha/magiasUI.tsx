// Peças de magia compartilhadas pela aba Magias e pelos favoritos: o mesmo cartão, os mesmos espaços e a mesma fonte de dados.
import { useState, type ReactNode } from "react";
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { resourceLabel2014 } from "../criador/regras-2014";
import { rotuloAtributo } from "../criador/rotulos";
import { RolagensDeAtaque } from "../dnd/CartaoAtaque";
import { avisarAtencao, avisarSucesso } from "../ui/aviso";
import { componentesDe, impedimentoDasMaos, temConjuradorDeGuerra } from "./componentes";
import { conjurar, danoNoNivel, espacosDaFicha, formasDeConjurar, pedeConcentracao, type Espaco } from "./conjurar";
import { ATRIBUTOS_CONJ, concedidosAtivos, somaTemporaria, usarRecurso } from "./estadoJogo";
import { LinhaHabilidade } from "./LinhaHabilidade";
import { Marcadores } from "./Marcadores";
import { acaoDaMagia, dadosDaMagia, magiasDaFicha, type FonteConjuracao, type MagiaDaFicha } from "./regrasFicha";
import { sinal, type PropsAba } from "./tipos";

type Base = Pick<PropsAba, "draft" | "sheet" | "stats" | "estado" | "onChange">;

/** Magias do personagem, as fontes de conjuração (atributo, CD, ataque) e se há o que mostrar na aba Magias. */
export function conjuracaoDaFicha({ draft, sheet, stats, estado }: Omit<Base, "onChange">) {
  const magias = magiasDaFicha(draft, sheet, concedidosAtivos(draft, estado));
  const fontes: FonteConjuracao[] = [...new Map(magias.flatMap(m => (m.fonte && m.cdFixa == null && !m.concedida ? [[m.fonte.chave, m.fonte] as const] : []))).values()];
  if (stats.spellDc != null && !fontes.some(f => f.chave === "classe")) {
    const atributo = ATRIBUTOS_CONJ.find(a => 8 + stats.prof + Math.floor((sheet.abilities[a] - 10) / 2) === stats.spellDc) ?? "int";
    fontes.unshift({ chave: "classe", rotulo: "Classe", atributo, cd: stats.spellDc, ataque: stats.spellAttack ?? 0 });
  }
  const espacos = espacosDaFicha(sheet);
  return { magias, fontes, espacos, tem: magias.length > 0 || fontes.length > 0 || espacos.length > 0 };
}

export function Usos({ draft, sheet, onChange, id, rotulo = resourceLabel2014(id) }: Pick<Base, "draft" | "sheet" | "onChange"> & { id: string; rotulo?: string }) {
  const r = sheet.resources[id];
  return <Marcadores rotulo={rotulo} maximo={r.maximum} disponiveis={r.remaining} onUsar={d => onChange(usarRecurso(draft, sheet, id, d))}/>;
}

export function ResumoDeConjuracao({ fontes, ataqueTemp }: { fontes: FonteConjuracao[]; ataqueTemp: number }) {
  if (!fontes.length) return null;
  return <ul className="ficha-fontes" aria-label="Atributo, CD e ataque">{fontes.map(f => <li key={f.chave}>{fontes.length > 1 && <span className="ficha-fonte-nome">{f.rotulo}</span>}
    <span><small>Atributo</small><strong title={rotuloAtributo(f.atributo)}>{rotuloAtributo(f.atributo).slice(0, 3).toLocaleUpperCase("pt-BR")}</strong></span><span><small>CD</small><strong>{f.cd}</strong></span><span><small>Ataque</small><strong>{sinal(f.ataque + ataqueTemp)}</strong></span></li>)}</ul>;
}

export function EspacosDeMagia({ espacos, rotulo = "Espaços de magia", ...p }: Pick<Base, "draft" | "sheet" | "onChange"> & { espacos: Espaco[]; rotulo?: string }) {
  if (!espacos.length) return null;
  return <ul className="mag-espacos" aria-label={rotulo}>{espacos.map(e => <li key={e.id}><small>{e.circulo}º círculo{e.pacto ? " · pacto" : ""}</small><Usos {...p} id={e.id}/></li>)}</ul>;
}

export function LinhaMagia({ item, favorito, onAbrir, onRemover, ...p }: Base & { item: MagiaDaFicha; favorito: ReactNode; onAbrir: () => void; onRemover?: () => void }) {
  const { draft, sheet, stats, estado, onChange } = p, { magia, fonte, origem } = item, d = dadosDaMagia(magia), acao = acaoDaMagia(d.tempo);
  const ataqueTemp = somaTemporaria(estado, "attacks");
  const cd = item.cdFixa ?? fonte?.cd, ataque = item.ataqueFixo ?? fonte?.ataque, dano0 = danoNoNivel(item, d.dano, draft.level);
  // Evocação Potencializada: +Int em uma rolagem de dano de magia de evocação de mago
  const potencializada = !!dano0 && sheet.features.some(f => f.endsWith("/empowered-evocation")) && item.magia.classes.includes("wizard") && item.magia.details.startsWith("Evocação") && item.magia.level > 0 ? Math.floor((sheet.abilities.int - 10) / 2) : 0;
  const dano = potencializada && dano0 ? dano0.replace(/(\d+d\d+)(\s*\+\s*\d+)?/, (_, d: string, k?: string) => `${d} + ${potencializada + (k ? Number(k.replace(/[^\d]/g, "")) : 0)}`).replace(" de dano", " de dano (Evocação Potencializada em uma rolagem)") : dano0;
  const formas = formasDeConjurar(draft, sheet, item), livres = formas.filter(f => f.disponivel);
  const [escolhida, setForma] = useState("");
  const forma = livres.find(f => f.id === escolhida) ?? livres[0];
  const concentrando = estado.concentracao === magia.name;
  const formula = /(\d+d\d+(?:\s*\+\s*\d+)?)/.exec(dano ?? "")?.[1]?.replace(/\s+/g, "");
  const linha = [d.ataque && ataque != null && `${sinal(ataque + ataqueTemp)} para atingir`, d.salvaguarda && `Teste de resistência de ${d.salvaguarda}${cd != null ? ` · CD ${cd}` : ""}`, dano, d.cura].filter((x): x is string => !!x);
  const marcas = [magia.level === 0 ? "Truque" : `${magia.level}º círculo`, pedeConcentracao(item) && "Concentração", magia.ritual && "Ritual", origem.includes("sempre preparada") && "Sempre preparada"].filter(Boolean).join(" · ");
  const componentes = componentesDe(magia.details);
  const classeDaMagia = fonte?.chave === "classe" ? [draft.classId] : fonte?.chave.startsWith("classe:") ? [fonte.chave.slice(7)] : [];
  const impedimento = item.concedida ? null : stats.armorWithoutProficiency
    ? "Há armadura equipada sem proficiência: não é possível conjurar com ela."
    : impedimentoDasMaos(componentes, sheet.inventory, classeDaMagia, temConjuradorDeGuerra(concedidosAtivos(draft, estado)));
  const material = !item.concedida && componentes.m && (componentes.custoso || componentes.consumido)
    ? `O componente exigido é ${componentes.material}\n\nConfirme que você o tem${componentes.consumido ? " e vai consumi-lo" : ""}.` : "";
  const lancar = async () => {
    if (!forma) return;
    const avisos = [impedimento, material].filter(Boolean);
    if (avisos.length && !(await confirmarApp([...avisos, impedimento ? "Conjurar mesmo assim por decisão do mestre?" : "Conjurar com este componente?"].join("\n\n"), { titulo: "Conjurar", acao: "Conjurar" }))) return;
    const r = conjurar(draft, sheet, item, forma.id);
    if (!r.ok) { avisarAtencao(r.motivo); return; }
    onChange(r.draft); avisarSucesso(r.texto);
  };
  return <LinhaHabilidade rotulo={magia.name} titulo={magia.name} favorito={favorito} acao={acao} ativa={concentrando ? "Concentrando" : undefined}
    resumo={[marcas, linha.join(" · ")].filter(Boolean).join(" · ")}
    controles={<>
      {livres.length > 1 && <select aria-label={`Como conjurar ${magia.name}`} value={forma.id} onChange={e => setForma(e.target.value)}>{livres.map(f => <option key={f.id} value={f.id}>{f.rotulo}</option>)}</select>}
      <button type="button" className="combate-botao" disabled={!forma} aria-label={`Conjurar ${magia.name}`} onClick={lancar}>{forma ? "Conjurar" : "Sem espaços"}</button></>}
    rodape={<><button type="button" className="ficha-link ficha-abrir" aria-label={`Abrir no Compêndio: ${magia.name}`} onClick={onAbrir}>Abrir no Compêndio</button>
      {onRemover && <button type="button" className="ficha-link ficha-abrir" aria-label={`Retirar ${magia.name}`} onClick={onRemover}>Retirar concessão</button>}</>}>
    <p className="muted">{[origem, d.tempo, d.alcance && `Alcance: ${d.alcance}`, d.duracao && `Duração: ${d.duracao}`, d.consumo].filter(Boolean).join(" · ")}</p>
    {(d.ataque && ataque != null || formula) && <RolagensDeAtaque desvantagem={estado.exaustao >= 3} semAcerto={!(d.ataque && ataque != null)} nome={magia.name} ataque={{ bonus: (ataque ?? 0) + ataqueTemp, dano: formula ? [{ parcelas: [{ formula, tipo: "" }] }] : [] }}/>}
    {impedimento && <p className="notice" role="note">{impedimento}</p>}
    <p className="ficha-texto">{magia.description.replace(/(\d)O\b/g, "$10")}</p>
  </LinhaHabilidade>;
}
