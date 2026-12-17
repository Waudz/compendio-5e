import { describe, expect, it } from "vitest";
import { detalheDeFicha, detalheDeNpc, identidadeDaLista, ROTULO_PESSOA } from "./camposDePessoa";
import { CAMPOS } from "./campos";
import { CAMPOS_ORIGEM } from "../ficha/campos";

describe("campos de pessoa", () => {
  it("só entram na identidade pública as chaves liberáveis, na ordem fixa", () => {
    expect(identidadeDaLista(["description", "history", "name", "residence", "class"])).toEqual(["name", "class", "residence", "description"]);
  });
  it("NPC de registro e ficha usam os mesmos rótulos", () => {
    const rotuloNpc = (id: string) => CAMPOS.npc.find(c => c.id === id)?.label;
    expect(rotuloNpc("occupation")).toBe(ROTULO_PESSOA.occupation);
    expect(rotuloNpc("birthplace")).toBe(ROTULO_PESSOA.birthplace);
    expect(CAMPOS_ORIGEM.map(([, r]) => r)).toEqual([ROTULO_PESSOA.occupation, ROTULO_PESSOA.birthplace, ROTULO_PESSOA.residence]);
  });
  it("linha de apoio do cartão", () => {
    expect(detalheDeNpc({ occupation: " Curandeira ", race: "Meio-elfa" })).toBe("Curandeira · Meio-elfa");
    expect(detalheDeNpc({ race: "Anão" })).toBe("Anão");
    expect(detalheDeNpc(undefined)).toBe("");
    expect(detalheDeFicha({ raca: "Humano", classe: "Mago", nivel: 3 })).toBe("Humano · Mago · nível 3");
    expect(detalheDeFicha({ classe: "Mago", nivel: null })).toBe("Mago");
  });
});
