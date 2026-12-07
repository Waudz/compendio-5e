// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const api = { bancoDeGaleriasDeItens: async () => true, imagensDeItens: vi.fn() };
vi.mock("../compendio/conhecimento", () => ({ useCodexApi: () => api }));
vi.mock("../CampaignsContext", () => ({ useCampaigns: () => ({ active: { campaign: { id: "c" } } }) }));
const { reiniciarImagensDeItens, useImagemDeItem } = await import("./imagensDeItens");
afterEach(cleanup);

it("ao reler a galeria mantém a imagem visível até a nova chegar, e também quando a leitura falha", async () => {
  api.imagensDeItens.mockResolvedValue([{ id: "x", itemId: "longsword", image: "a.webp" }]);
  const vistos: (string | null | undefined)[] = [];
  function Tela() { const url = useImagemDeItem("longsword"); vistos.push(url); return <p>{url ?? "-"}</p>; }
  render(<Tela/>);
  await screen.findByText("a.webp");
  vistos.length = 0;
  api.imagensDeItens.mockRejectedValue(new Error("sem rede"));
  act(() => reiniciarImagensDeItens());
  await waitFor(() => expect(api.imagensDeItens).toHaveBeenCalledTimes(2));
  api.imagensDeItens.mockResolvedValue([{ id: "y", itemId: "longsword", image: "b.webp" }]);
  act(() => reiniciarImagensDeItens());
  await screen.findByText("b.webp");
  expect(vistos.every(v => v === "a.webp" || v === "b.webp")).toBe(true);
});
