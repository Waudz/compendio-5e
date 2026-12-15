// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { QuemRecebeMoedas, useQuemRecebeMoedas, type Alvo } from "./QuemRecebeMoedas";

function Teste({ personagens }: { personagens: Alvo[] }) {
  const e = useQuemRecebeMoedas(personagens);
  return <><QuemRecebeMoedas personagens={personagens} estado={e}/><output>{`${e.alvos.join(",")}|${e.dividirAutomaticamente}`}</output></>;
}
const tres = [{ id: "a", nome: "Ana" }, { id: "b", nome: "Brom" }, { id: "c", nome: "Caio" }];

afterEach(cleanup);
describe("quem recebe moedas", () => {
  it("um único personagem recebe sem precisar escolher", () => {
    const t = render(<Teste personagens={[tres[0]]}/>);
    expect(t.container.querySelector("output")!.textContent).toBe("a|true");
    expect(t.queryByRole("button", { name: /Selecionar todos/ })).toBeNull();
  });
  it("um só escolhido recebe tudo mesmo com a divisão manual", () => {
    const t = render(<Teste personagens={tres}/>);
    fireEvent.click(t.getByRole("checkbox", { name: /Dividir igualmente/ }));
    fireEvent.click(within(t.getByRole("group", { name: "Quem recebe moedas" })).getByRole("checkbox", { name: "Brom" }));
    expect(t.container.querySelector("output")!.textContent).toBe("b|true");
  });
  it("selecionar todos marca exatamente os personagens e vira limpar", () => {
    const t = render(<Teste personagens={tres}/>);
    fireEvent.click(within(t.getByRole("group", { name: "Quem recebe moedas" })).getByRole("checkbox", { name: "Caio" }));
    fireEvent.click(t.getByRole("button", { name: "Selecionar todos os destinatários" }));
    expect(t.container.querySelector("output")!.textContent).toBe("a,b,c|true");
    expect(within(t.getByRole("group", { name: "Quem recebe moedas" })).getAllByRole("checkbox").every(c => (c as HTMLInputElement).checked)).toBe(true);
    fireEvent.click(t.getByRole("button", { name: "Limpar destinatários" }));
    expect(t.container.querySelector("output")!.textContent).toBe("|true");
  });
});
