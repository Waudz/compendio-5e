import { guardarConvite } from "./convite";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AuthGate } from "./AuthGate";
import { AuthProvider } from "./AuthContext";
import { CampaignsProvider } from "./CampaignsContext";
import { RegistrosProvider } from "./RegistrosContext";
import "./style.css";
import { preCarregarEditor } from "./EditorLazy";
import { iniciarTema } from "./tema";
import { registrarPwa } from "./pwa";
import { manterAbasNoTopo } from "./ui/abasFixas";
import { instalarDiagnosticoVoltar } from "./diagnosticoVoltar";
instalarDiagnosticoVoltar();   // temporário: registro do Voltar
guardarConvite();   // antes de qualquer redirecionamento de entrada

manterAbasNoTopo();

iniciarTema();
registrarPwa();
const root = ReactDOM.createRoot(document.getElementById("root")!);
preCarregarEditor();
const demo = __PREVIEW_DEMO__ ? (new URLSearchParams(window.location.search).get("demo") === "jogador" ? "jogador" : "mestre") : import.meta.env.DEV ? new URLSearchParams(window.location.search).get("demo") : null;
if (__PREVIEW_DEMO__) {
  document.title = "Preview experimental — Compêndio";
  const aviso = document.createElement("div");
  aviso.textContent = "PREVIEW EXPERIMENTAL · dados simulados · não use dados reais";
  aviso.style.cssText = "position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#704c13;color:white;text-align:center;font:12px sans-serif;padding:3px;pointer-events:none";
  document.body.append(aviso);
}
if (demo === "criador-piloto") {
  void import("./dev/character-pilot").then(({ default: CharacterPilot }) => root.render(<React.StrictMode><CharacterPilot/></React.StrictMode>));
} else if (demo === "compendio-piloto") {
  void import("./dev/compendium-pilot").then(({ default: CompendiumPilot }) => root.render(<React.StrictMode><CompendiumPilot/></React.StrictMode>));
} else if (demo === "mestre" || demo === "jogador") {
  void import("./dev/demo").then(({ DemoRoot }) => root.render(<React.StrictMode><DemoRoot papel={demo}/></React.StrictMode>));
} else {
  root.render(<React.StrictMode><AuthProvider><CampaignsProvider><RegistrosProvider><AuthGate><App /></AuthGate></RegistrosProvider></CampaignsProvider></AuthProvider></React.StrictMode>);
}
