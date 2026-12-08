import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { useAbrirEmAba } from "../abrirEmAba";
import { ImagemLinha } from "./ComponentesCategoria";
import { type LinhaCompendio } from "./consulta";
import { EVENTO_CODEX, useCodexApi } from "./conhecimento";
import type { TabSpec } from "../workspace";

const niveis = new Map<string, string>();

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
  // um nível por vez; o nível aberto é lembrado ao voltar à lista
  const [nivel, setNivel] = useState(() => (cid && niveis.get(cid)) || "");
  const entrar = (id: string) => { if (cid) niveis.set(cid, id); setNivel(id); };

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

  const porId = new Map(locais.map(l => [l.id, l]));
  const atual = porId.has(nivel) ? nivel : "";
  const caminho: LinhaCompendio[] = [];
  for (let id = atual; id && porId.has(id) && caminho.length < 20; id = pais?.get(id) ?? "") caminho.unshift(porId.get(id)!);

  return <div className="cd-niveis">
    {caminho.length > 0 && <nav aria-label="Caminho dos locais" className="cd-niveis-caminho">
      <button type="button" className="btn-link" onClick={() => entrar("")}>Todos os locais</button>
      {caminho.map((l, i) => <span key={l.id}><ChevronRight size={13} aria-hidden="true"/>{i === caminho.length - 1
        ? <button type="button" className="btn-link" aria-current="location" onClick={() => abrir(l.spec)}>{l.title}</button>
        : <button type="button" className="btn-link" onClick={() => entrar(l.id)}>{l.title}</button>}</span>)}
    </nav>}
    <ul className="cd-indice-locais" aria-label="Hierarquia de locais">
      {(filhos.get(atual) ?? []).map(local => {
        const abaixo = filhos.get(local.id)?.length ?? 0;
        return <li key={local.id}>
          <div className="cd-indice-local">
            <button type="button" className="cd-card-main" onClick={e => { if (!nav.aoClicar(e, local.spec)) abrir(local.spec); }}
              onAuxClick={e => nav.aoBotaoDoMeio(e, local.spec)} onContextMenu={e => nav.aoClicarDireito(e, local.spec)}>
              <ImagemLinha row={local} size={32}/><strong>{local.title}</strong>{" "}
              <small>{local.entry?.fields?.type}</small>
            </button>
            {abaixo > 0 && <button className="btn-link cd-indice-entrar" type="button" aria-label={`Locais em ${local.title}`} title={`Locais em ${local.title}`}
              onClick={() => entrar(local.id)}>{abaixo}<ChevronRight size={16} aria-hidden="true"/></button>}
          </div>
        </li>;
      })}
    </ul>
  </div>;
}
