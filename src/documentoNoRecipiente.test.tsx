// @vitest-environment jsdom
/** Documento (Descoberta) dentro do inventário compartilhado de um recipiente: aparece em Documentos, mostra o tipo e abre o leitor. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("./compendio/conhecimento", async original => ({ ...(await original<typeof import("./compendio/conhecimento")>()), useCodexApi: () => ({}), useConhecimento: () => ({ items: [] }) }));
vi.mock("./CampaignsContext", async original => ({ ...(await original<typeof import("./CampaignsContext")>()), useCampaigns: () => ({ active: { campaign: { id: "c" }, role: "mestre" } }) }));
vi.mock("./catalogue/campanha", async original => ({ ...(await original<typeof import("./catalogue/campanha")>()), useVersaoCatalogo: () => 0 }));

import { ConteudoDoArmazenamento } from "./npc/Comercio";
import { depositoDoPreparado } from "./recipientePreparado";
import type { Documento } from "./compendio/conhecimento";
import type { ItemLoot } from "./loot";

afterEach(cleanup);
const antigos: ItemLoot[] = [{ id: "dg", nome: "Diário de Aventureiro", quantidade: 1, descobertaId: "d1" }, { id: "a", itemId: "dagger", nome: "Adaga", quantidade: 1 }];
const diario: Documento = { entryId: "d1", title: "Diário de Aventureiro", type: "Diário", released: false, holders: [], content: [{ type: "paragraph", content: [{ type: "text", text: "Primeiro dia na trilha das aranhas." }] }] as never };

describe("documento no recipiente preparado", () => {
  it("entra em Documentos com o tipo e abre o leitor compartilhado, sem recriar o registro", () => {
    render(<ConteudoDoArmazenamento d={depositoDoPreparado({ id: "r", nome: "Cadáver", itens: antigos })} preparado={{ salvar: () => {}, documentoDe: id => (id === "dg" ? diario : undefined) }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Documentos" }));
    expect(screen.getByText("Diário de Aventureiro")).toBeTruthy();
    expect(screen.queryByText("Adaga")).toBeNull();
    expect(screen.getByText("Diário")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Diário de Aventureiro/ })[0]);
    const janela = screen.getByRole("dialog");
    expect(within(janela).getByText(/Primeiro dia na trilha/)).toBeTruthy();
  });
});
