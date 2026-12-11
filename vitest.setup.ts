// Testes de interface que carregam o catálogo (Bestiário, magias) ou fazem várias leituras assíncronas podem passar de 1 s quando a suíte inteira roda em paralelo
// (máquina lenta ou CI). O limite padrão das consultas assíncronas do Testing Library (1 s) gerava falhas intermitentes que passavam ao rodar o arquivo isolado.
import { configure } from "@testing-library/dom";
configure({ asyncUtilTimeout: 5000 });

if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
}

import { afterEach } from "vitest";
import { limparSelecoes } from "./src/ui/selecoes";
// a seleção dos exploradores vale pela sessão; entre testes não
afterEach(limparSelecoes);
