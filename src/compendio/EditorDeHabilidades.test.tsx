// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { EditorDeHabilidades } from "./EditorDeHabilidades";
import { lerAtaque } from "../dnd/rolagens";

const guarda = { atributos: { str: 13, dex: 12, con: 12, int: 10, wis: 11, cha: 10 }, nd: 0.125 };
const lanca = { n: "Lança", en: "Spear", t: "Ataque Corpo a Corpo ou à Distância com Arma: +3 para atingir, alcance 1,5 m ou distância 6/18 m, um alvo. Acerto: 4 (1d6 + 1) de dano perfurante.", tr: true, grupo: "ACTION" as const };
const apito = { n: "Apito", en: "Whistle", t: "O guarda sopra o apito e chama reforços.", tr: true, grupo: "BONUS_ACTION" as const };
afterEach(cleanup);

function Palco({ aoMudar }: { aoMudar: (v: unknown) => void }) {
  const [v, setV] = useState({ tracos: [] as never[], acoes: [lanca, apito] });
  return <EditorDeHabilidades tracos={v.tracos} acoes={v.acoes} criatura={guarda} onChange={p => { const n = { ...v, ...p }; setV(n as typeof v); aoMudar(n); }}/>;
}

describe("editor compacto de ações e habilidades", () => {
  it("lista linhas por grupo, sem formulários abertos", () => {
    render(<Palco aoMudar={() => {}}/>);
    expect(within(screen.getByRole("region", { name: "Ações" })).getByText("Lança")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Ações bônus" })).getByText("Apito")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("+3 · 1d6 + 1 perfurante · 1,5 m ou distância 6/18 m")).toBeTruthy();
  });
  it("trocar a Lança pela Adaga: escolher a arma só preenche o formulário; a ação muda ao confirmar", () => {
    const aoMudar = vi.fn();
    render(<Palco aoMudar={aoMudar}/>);
    fireEvent.click(screen.getByLabelText("Editar Lança"));
    expect((screen.getByLabelText("Dano (fórmula)") as HTMLInputElement).value).toBe("1d6 + 1");   // o mesmo formulário, já preenchido
    fireEvent.change(screen.getByLabelText("Arma do catálogo"), { target: { value: "dagger" } });
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe("Adaga");
    expect(aoMudar).not.toHaveBeenCalled();   // nada gravado ainda
    fireEvent.change(screen.getByLabelText("Descrição adicional"), { target: { value: "" } });
    fireEvent.click(screen.getByText("Salvar"));
    expect(screen.queryByRole("dialog")).toBeNull();
    const salvo = aoMudar.mock.calls.at(-1)![0] as { acoes: { n: string; t: string }[] };
    expect(salvo.acoes.map(a => a.n)).toEqual(["Adaga", "Apito"]);
    expect(lerAtaque(salvo.acoes[0].t)).toBeTruthy();
    expect(salvo.acoes[0].t).toContain("de dano perfurante");
  });
  it("ação especial continua em texto livre e pode ser editada; remover tudo é possível", () => {
    const aoMudar = vi.fn();
    render(<Palco aoMudar={aoMudar}/>);
    fireEvent.click(screen.getByLabelText("Editar Apito"));
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "Sopra o apito duas vezes." } });
    fireEvent.click(screen.getByText("Salvar"));
    expect((aoMudar.mock.calls.at(-1)![0] as { acoes: { t: string }[] }).acoes[1].t).toBe("Sopra o apito duas vezes.");
    for (const nome of ["Lança", "Apito"]) { fireEvent.click(screen.getByLabelText(`Ações de ${nome}`)); fireEvent.click(screen.getByText("Remover")); }
    expect((aoMudar.mock.calls.at(-1)![0] as { acoes: unknown[] }).acoes).toEqual([]);
  });
  it("adicionar usa o mesmo formulário e só inclui ao confirmar", () => {
    const aoMudar = vi.fn();
    render(<Palco aoMudar={aoMudar}/>);
    fireEvent.click(screen.getByLabelText("Adicionar em Ações"));
    fireEvent.change(screen.getByLabelText("Arma do catálogo"), { target: { value: "dagger" } });
    expect(aoMudar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Adicionar$/ }));
    expect((aoMudar.mock.calls.at(-1)![0] as { acoes: { n: string }[] }).acoes.map(a => a.n)).toEqual(["Lança", "Apito", "Adaga"]);
  });
});
