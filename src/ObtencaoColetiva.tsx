import { useState } from "react";
import { configurarCriatura, type Encontro } from "./combate";
import { OBTENCAO_PADRAO, registrarObtencao, textoLoot, totalValido, type LinhaLoot } from "./loot";
import { Modal } from "./ui/Modal";

export function linhasDaCriatura(enc: Encontro, id: string): LinhaLoot[] {
  return (enc.atual?.loot ?? []).filter(l => l.origem.tipo === "criatura" && l.origem.criaturaId === id);
}

export function criaturasQuePodemObter(enc: Encontro, selecionadas: readonly string[]) {
  return (enc.atual?.criaturas ?? []).flatMap(c => {
    if (c.situacao !== "derrotada" || !selecionadas.includes(c.participanteId)) return [];
    const p = enc.participantes.find(p => p.id === c.participanteId);
    const regra = (p && configurarCriatura(p, Number(c.id.split("#").at(-1))).obtencao) ?? OBTENCAO_PADRAO;
    const resultados = c.resultadosObtencao ?? [];
    const linhas = linhasDaCriatura(enc, c.id).filter(l => l.cd !== undefined && l.quantidade > l.distribuida);
    const melhor = Math.max(...resultados);
    return linhas.some(l => l.cd! > melhor) && (regra.tentativas === null || resultados.length < regra.tentativas)
      ? [{ c, regra, linhas, melhor, resultados }] : [];
  });
}

export function ObtencaoColetiva({ enc, selecionadas, salvar, fechar }: {
  enc: Encontro; selecionadas: string[]; salvar: (e: Encontro) => void; fechar: () => void;
}) {
  const [totais, setTotais] = useState<Record<string, string>>({});
  const candidatas = criaturasQuePodemObter(enc, selecionadas);
  const lidas = candidatas.map(a => {
    const texto = totais[a.c.id] ?? "";
    return { ...a, total: texto.trim() && totalValido(Number(texto)) ? Number(texto) : undefined };
  });
  const resumo = new Map<string, { nome: string; quantidade: number }>();
  for (const a of lidas) for (const l of a.linhas) {
    if (a.total === undefined || a.total < l.cd! || a.melhor >= l.cd!) continue;
    const chave = JSON.stringify([l.itemId, l.baseItemId, l.imageId, l.nome, l.descricao, l.descobertaId]);
    resumo.set(chave, { nome: l.nome, quantidade: (resumo.get(chave)?.quantidade ?? 0) + l.quantidade - l.distribuida });
  }
  const registrar = () => {
    const atualizado = lidas.reduce((e, a) => a.total === undefined ? e : registrarObtencao(e, a.c.id, a.total, a.regra), enc);
    if (atualizado !== enc) salvar(atualizado);
    fechar();
  };
  return <Modal titulo="Obter materiais" onFechar={fechar} largura={770}
    acoes={<><button type="button" className="btn-secondary" onClick={fechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!lidas.some(a => a.total !== undefined)} onClick={registrar}>Registrar resultados</button></>}>
    <p className="muted">{enc.nome} · {candidatas.length} elegíveis</p>
    <ul className="enc-obtencao-lista">{lidas.map(a => <li key={a.c.id}>
      <div><strong>{a.c.nome}</strong><small>{[a.regra.teste, a.regra.tempo, a.regra.tentativas !== null ? `${a.resultados.length}/${a.regra.tentativas} tentativas` : undefined].filter(Boolean).join(" · ")}</small></div>
      <label>Resultado<input type="number" step={1} aria-label={`Resultado de ${a.c.nome}`} value={totais[a.c.id] ?? ""}
        onChange={e => setTotais({ ...totais, [a.c.id]: e.target.value })}/></label>
      <ul>{a.linhas.map(l => <li key={l.id}>{textoLoot(l)} · CD {l.cd} · {a.melhor >= l.cd! ? "Já obtido" : a.total === undefined ? "Aguardando resultado" : a.total >= l.cd! ? "Obtido" : "Não obtido"}</li>)}</ul>
    </li>)}</ul>
    <h3>Materiais obtidos nesta operação</h3>
    {resumo.size ? <ul aria-live="polite">{[...resumo].map(([id, r]) => <li key={id}>{textoLoot(r)}</li>)}</ul> : <p className="muted">Nenhum material adicional.</p>}
  </Modal>;
}
