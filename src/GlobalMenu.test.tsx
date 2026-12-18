// @vitest-environment jsdom
import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {cleanup, fireEvent, screen, waitFor, within} from "@testing-library/react";
import {memoryStorage, renderApp} from "./testUtils";
import {activeKey} from "./CampaignsContext";
import type {CampaignApi} from "./campaigns";
let mobile = true;
beforeEach(() => {
  mobile = true; vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("matchMedia", (q:string) => ({matches:mobile && q.includes("max-width"),addEventListener(){},removeEventListener(){}}));
  vi.stubGlobal("ResizeObserver", class {observe(){} unobserve(){} disconnect(){}});
});
afterEach(cleanup);
const api = (role:"mestre"|"jogador") => ({list: async () => ({ok:true,data:[{role,campaign:{id:"ca",name:"Mesa",description:"",created_at:""}}]})}) as CampaignApi;
it.each(["mestre", "jogador"] as const)("menu %s contém só ações disponíveis e evita duplicar a navegação", async role => {
  localStorage.setItem(activeKey("u1"),"ca"); await renderApp({api:api(role)});
  const bottom = within(await screen.findByRole("navigation",{name:"Navegação mobile"},{timeout:8000}));
  expect(document.querySelector('.mobile-topbar [aria-label="Abrir menu"]')).toBeNull();
  fireEvent.click(bottom.getByRole("button",{name:"Menu"}));
  const menu = within(await screen.findByRole("region",{name:"Menu de navegação"},{timeout:8000}));
  for (const label of ["Perfil","Diário"]) expect(menu.getByRole("button",{name:label})).toBeTruthy();
  // o Menu do celular agora lista todos os módulos (Anotações, Iniciativa e Configurações incluídos); só Início, Compêndio e a conta ficam de fora
  for (const label of ["Início","Compêndio","Minha conta","Sair"]) expect(menu.queryByRole("button",{name:label})).toBeNull();
  expect(menu.queryByRole("button",{name:"Encontros"}) !== null).toBe(role === "mestre");
  expect(menu.queryByRole("button",{name: "Personagens"})).not.toBeNull();
  expect(menu.queryByRole("button",{name: "Meus personagens"})).toBeNull();
  expect(document.querySelectorAll('.mobile-bottom-nav [aria-current="page"]')).toHaveLength(1);   // o próprio Menu
  fireEvent.click(bottom.getByRole("button",{name:"Início"})); await waitFor(() => expect(screen.queryByRole("region",{name:"Menu de navegação"})).toBeNull());
  expect(bottom.getByRole("button",{name:"Início"}).getAttribute("aria-current")).toBe("page");
});
it("no computador há um único item Perfil no menu lateral", async () => {
  mobile = false; await renderApp();
  expect(await screen.findByRole("button",{name:"Perfil"})).toBeTruthy();
  for (const label of ["Configurações","Conta"]) expect(screen.queryByRole("button",{name:label})).toBeNull();
});
it("o Perfil preserva o tema salvo e Sobre usa a versão do menu", async () => {
  localStorage.setItem("compendio5e:preferencia-tema","claro"); await renderApp();
  const open = () => fireEvent.click(within(screen.getByRole("navigation",{name:"Navegação mobile"})).getByRole("button",{name:"Menu"}));
  open(); const version = screen.getByText(/^Compêndio [0-9].*Alpha$/).textContent;
  fireEvent.click(within(screen.getByRole("region",{name:"Menu de navegação"})).getByRole("button",{name:"Perfil"}));
  const select = await screen.findByLabelText("Tema neste aparelho"); expect((select as HTMLSelectElement).value).toBe("claro");
  fireEvent.change(select,{target:{value:"escuro"}}); expect(localStorage.getItem("compendio5e:preferencia-tema")).toBe("escuro");
  open(); expect(screen.getByText(/^Compêndio [0-9].*Alpha$/).textContent).toBe(version);
  fireEvent.click(within(screen.getByRole("region",{name:"Menu de navegação"})).getByRole("button",{name:"Perfil"}));
  fireEvent.click(await screen.findByRole("button",{name:"Sobre o Compêndio"}));
  expect(await screen.findByRole("heading",{name:"Sobre o Compêndio"})).toBeTruthy();
  expect(screen.getByRole("link",{name:"Repositório e documentação do projeto"}).getAttribute("href")).toBe("https://github.com/Waudz/compendio-5e");
});
