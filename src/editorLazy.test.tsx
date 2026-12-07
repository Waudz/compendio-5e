// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorLazy } from "./EditorLazy";

afterEach(cleanup);
describe("editor que não carrega", () => {
  it("não altera o conteúdo e a nova tentativa faz um import novo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onChange = vi.fn();
    let vezes = 0;
    const carregar = () => (++vezes === 1 ? Promise.reject(new TypeError("Failed to fetch dynamically imported module")) : Promise.resolve({ default: () => <p>editor pronto</p> }));
    render(<EditorLazy inicial={[]} onChange={onChange} carregar={carregar}/>);
    expect((await screen.findByRole("alert")).textContent).toContain("intacto");
    expect(screen.getByRole("button", { name: "Recarregar o aplicativo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("editor pronto")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
});
