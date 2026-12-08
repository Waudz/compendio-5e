import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { useAbrirEmAba } from "../abrirEmAba";
import { ImagemLinha } from "./ComponentesCategoria";
import { type LinhaCompendio } from "./consulta";
import { EVENTO_CODEX, useCodexApi } from "./conhecimento";
import type { TabSpec } from "../workspace";

export function IndiceDeLocais({ locais, abrir }: { locais: LinhaCompendio[]; abrir: (s: TabSpec) => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, nav = useAbrirEmAba();
  const ids = JSON.stringify(locais.map(l => l.id).sort());
  const [estado, setEstado] = useState<{ cid: string; api: typeof api; ids: string; pais: Map<string, string> }>();
  const [revisao, revisar] = useState(0);
  useEffect(() => {
    const atualizar = () => revisar(n => n + 1);
    window.addEventListener(EVENTO_CODEX, atualizar);
    return () => window.removeEventListener(EVENTO_CODEX, atualizar);
  }, []);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!api || !cid) return;
    const registros = JSON.parse(ids) as string[];
    let ativo = true;
    const ler = async () => {
      const visiveis = new Set(registros), pais = new Map<string, string>();
      // Aproveita a projeção de vínculos do servidor, inclusive na visão de jogador.
      for (let i = 0; ativo && i < registros.length; i += 8) {
        await Promise.all(registros.slice(i, i + 8).map(async id => {
          const links = await api.links(cid, id);
          const paisVisiveis = [...new Set(links.filter(l => l.outgoing && l.kind === "located" && l.category === "location" && visiveis.has(l.targetId)).map(l => l.targetId))];
          if (paisVisiveis.length === 1) pais.set(id, paisVisiveis[0]);
        }));
      }
      // Vínculos legados inconsistentes não podem deixar um registro inacessível.
      for (const id of registros) {
        const vistos = new Set<string>();
        let atual: string | undefined = id;
        while (atual && pais.has(atual)) {
          if (vistos.has(atual)) { pais.delete(atual); break; }
          vistos.add(atual); atual = pais.get(atual);
        }
      }
      return pais;
    };
    void ler().then(pais => { if (ativo) setEstado({ cid, api, ids, pais }); },
      () => { if (ativo) setEstado({ cid, api, ids, pais: new Map() }); });
    return () => { ativo = false; };
  }, [api, cid, ids, revisao]);

  const pais = estado?.cid === cid && estado?.api === api && estado?.ids === ids ? estado.pais : undefined;
  const filhos = useMemo(() => {
    const grupos = new Map<string, LinhaCompendio[]>();
    for (const local of locais) {
      const pai = pais?.get(local.id) ?? "";
      const grupo = grupos.get(pai) ?? [];
      grupo.push(local); grupos.set(pai, grupo);
    }
    return grupos;
  }, [locais, pais]);

  const renderizar = (grupo: LinhaCompendio[], raiz = false) => <ul className="cd-indice-locais" aria-label={raiz ? "Hierarquia de locais" : undefined}>
    {grupo.map(local => {
      const abaixo = filhos.get(local.id) ?? [], aberto = abertos.has(local.id);
      return <li key={local.id}>
        <div className="cd-indice-local">
          {abaixo.length > 0 ? <button className="btn-link cd-indice-expandir" type="button" aria-expanded={aberto} aria-label={`Locais em ${local.title}`}
            onClick={() => setAbertos(atuais => { const n = new Set(atuais); if (!n.delete(local.id)) n.add(local.id); return n; })}><ChevronRight size={16} aria-hidden="true"/></button> : <span/>}
          <button type="button" className="cd-card-main" onClick={e => { if (!nav.aoClicar(e, local.spec)) abrir(local.spec); }}
            onAuxClick={e => nav.aoBotaoDoMeio(e, local.spec)} onContextMenu={e => nav.aoClicarDireito(e, local.spec)}>
            <ImagemLinha row={local} size={32}/><strong>{local.title}</strong>{" "}
            <small>{local.entry?.fields?.type}</small>
          </button>
        </div>
        {aberto && abaixo.length > 0 && renderizar(abaixo)}
      </li>;
    })}
  </ul>;

  return renderizar(filhos.get("") ?? [], true);
}
