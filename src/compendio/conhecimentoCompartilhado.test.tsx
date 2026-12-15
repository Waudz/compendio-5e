// @vitest-environment jsdom
// Desempenho (P0 pós-sessão de 12/12): todas as telas compartilham UMA leitura do Compêndio, e com o carimbo (0071)
// a lista inteira só volta pela rede quando algo mudou.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodexProvider, avisarConhecimento, useConhecimento, type CodexApi } from "./conhecimento";
vi.mock("../AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, client: null, status: "authenticated" }) }));
vi.mock("../CampaignsContext", () => ({ useCampaigns: () => ({ active: { campaign: { id: "ca" }, role: "jogador" } }) }));
vi.mock("../modoJogador", () => ({ useModoJogador: () => ({ ativa: false }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

const Tela = ({ nome }: { nome: string }) => { const { items, loading } = useConhecimento(); return <p>{nome}: {loading ? "…" : items.map(i => i.title).join(",")}</p>; };
function montar(api: Partial<CodexApi>) {
  return render(<CodexProvider api={api as CodexApi}>{["a", "b", "c", "d", "e"].map(n => <Tela key={n} nome={n} />)}</CodexProvider>);
}
const tick = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });

describe("leitura compartilhada do Compêndio", () => {
  it("cinco telas abertas fazem uma leitura só; sem mudança no carimbo, o relógio não baixa a lista de novo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let carimbo = "c1";
    const list = vi.fn(async () => [{ id: "1", title: "Dain" }] as never), listStamp = vi.fn(async () => carimbo);
    const v = montar({ list, listStamp });
    await tick();
    expect(list).toHaveBeenCalledTimes(1);
    expect(v.getByText("a: Dain")).toBeTruthy(); expect(v.getByText("e: Dain")).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(60_000); }); await tick();
    expect(listStamp).toHaveBeenCalledTimes(2);   // a leitura inicial e a verificação do minuto
    expect(list).toHaveBeenCalledTimes(1);
    carimbo = "c2";
    await act(async () => { vi.advanceTimersByTime(60_000); }); await tick();
    expect(list).toHaveBeenCalledTimes(2);
  });
  it("uma gravação (aviso local) relê sem depender do carimbo; banco sem a 0071 relê como antes", async () => {
    const list = vi.fn(async () => [] as never);
    montar({ list });
    await tick();
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => { avisarConhecimento(); }); await tick();
    expect(list).toHaveBeenCalledTimes(2);
    await act(async () => { window.dispatchEvent(new Event("focus")); }); await tick();
    expect(list).toHaveBeenCalledTimes(3);
  });
});
