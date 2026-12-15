import {Castle, Settings, Shield, Eye, UserRound, Users, BookMarked} from "lucide-react";
import { useCampaigns} from "./CampaignsContext";
import {useModoJogador} from "./modoJogador";
import {useUnsaved} from "./unsaved";
import {APP_PHASE, APP_VERSION} from "./version";
import type {TabSpec} from "./workspace";

/** Página "Menu" do celular. No computador, as páginas ficam no menu lateral e a campanha no seletor ao lado do nome dela. */
export function GlobalMenu({onNavigate, onClose}: {onNavigate: (s: TabSpec) => void; onClose: () => void}) {
  const {active, memberships, setActive} = useCampaigns(), unsaved = useUnsaved();
  const previa = useModoJogador();
  const master = active?.role === "mestre";
  const go = (s: TabSpec) => {onClose(); onNavigate(s);};
  const conteudo = <>
      {memberships.length > 0 && <label className="menu-campanha">Campanha ativa
        <select value={active?.campaign.id ?? ""} onChange={async e => { const id = e.target.value; if (await unsaved.confirmAll()) setActive(id); }}>
          {memberships.map(m => <option key={m.campaign.id} value={m.campaign.id}>{m.campaign.name}</option>)}
        </select></label>}
      {previa.permitida && <section className="global-menu-group" aria-label="Visualização"><button onClick={async () => { if (await unsaved.confirmAll()) { previa.alternar(); onClose(); } }}><Eye size={18}/>{previa.ativa ? "Voltar à visão de mestre" : "Ver como jogador"}</button></section>}
      <section className="global-menu-group" aria-label="Campanha"><h2>Campanha</h2>
        <button onClick={() => go({kind:"secao", ref:"campanhas"})}><Castle size={18}/>Minhas campanhas</button>
        {active && <button onClick={() => go({kind:"secao", ref:"configuracoes"})}><Settings size={18}/>{master ? "Configurações da campanha" : "Participantes e saída"}</button>}
        {active && <><button onClick={() => go({kind:"secao", ref:"personagens"})}><Users size={18}/>Personagens</button>
          <button onClick={() => go({kind:"secao", ref:"diario"})}><BookMarked size={18}/>Diário</button>
          {master && <button onClick={() => go({kind:"secao", ref:"encontros"})}><Shield size={18}/>Encontros</button>}</>}
      </section>
      <section className="global-menu-group" aria-label="Perfil"><button onClick={() => go({kind:"conta", ref:"perfil"})}><UserRound size={18}/>Perfil</button></section>
      <footer className="global-menu-group"><small>Compêndio {APP_VERSION} · {APP_PHASE}</small></footer>
  </>;
  return <div className="content menu-pagina" role="region" aria-label="Menu de navegação">{conteudo}</div>;
}
