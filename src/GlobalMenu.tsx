import {Castle, Settings, Eye, UserRound} from "lucide-react";
import {dividirMenu} from "./MenuSuperior";
import { useCampaigns} from "./CampaignsContext";
import {useModoJogador} from "./modoJogador";
import {useUnsaved} from "./unsaved";
import {APP_PHASE, APP_VERSION} from "./version";
import {tabId, type TabSpec} from "./workspace";

/** Página "Menu" do celular: as mesmas telas do "Módulos" do computador, agrupadas, mais a conta. */
export function GlobalMenu({onNavigate, onClose}: {onNavigate: (s: TabSpec) => void; onClose: () => void}) {
  const {active, memberships, setActive} = useCampaigns(), unsaved = useUnsaved();
  const previa = useModoJogador();
  const master = active?.role === "mestre";
  const {modulos} = dividirMenu(active?.role ?? null);
  const go = (s: TabSpec) => {onClose(); onNavigate(s);};
  const conteudo = <>
      {memberships.length > 0 && <label className="menu-campanha">Campanha ativa
        <select value={active?.campaign.id ?? ""} onChange={async e => { const id = e.target.value; if (await unsaved.confirmAll()) setActive(id); }}>
          {memberships.map(m => <option key={m.campaign.id} value={m.campaign.id}>{m.campaign.name}</option>)}
        </select></label>}
      {previa.permitida && <section className="global-menu-group" aria-label="Visualização"><button type="button" onClick={async () => { if (await unsaved.confirmAll()) { previa.alternar(); onClose(); } }}><Eye size={18}/>{previa.ativa ? "Voltar à visão de mestre" : "Ver como jogador"}</button></section>}
      {modulos.map(g => <section key={g.titulo} className="global-menu-group" aria-label={g.titulo}><h2>{g.titulo}</h2>
        {g.itens.map(i => <button type="button" key={tabId(i.spec)} onClick={() => go(i.spec)}><i.icone size={18}/>{i.titulo}</button>)}</section>)}
      <section className="global-menu-group" aria-label="Conta"><h2>Conta</h2>
        <button type="button" onClick={() => go({kind:"secao", ref:"campanhas"})}><Castle size={18}/>Minhas campanhas</button>
        {active && !master && <button type="button" onClick={() => go({kind:"secao", ref:"configuracoes"})}><Settings size={18}/>Participantes e saída</button>}
        <button type="button" onClick={() => go({kind:"conta", ref:"perfil"})}><UserRound size={18}/>Perfil</button></section>
      <footer className="global-menu-group"><small>Compêndio {APP_VERSION} · {APP_PHASE}</small></footer>
  </>;
  return <div className="content menu-pagina" role="region" aria-label="Menu de navegação">{conteudo}</div>;
}
