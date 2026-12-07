import { describe, expect, it } from "vitest";
import { componentesDe, impedimentoDasMaos, temConjuradorDeGuerra } from "./componentes";

const eq = (...ids: string[]) => ids.map(itemId => ({ itemId, equipped: true }));
const V = componentesDe("Evocação · Componentes: V · Duração: x"), VS = componentesDe("Componentes: V,S · x"), VSM = componentesDe("Componentes: V,S,M (A bit of holy text.) · x");
const CARO = componentesDe("Componentes: V,S,M (Diamonds worth 300gp, which the spell consumes.) · x");

describe("componentes e mãos", () => {
  const cheio = eq("longsword", "shield");
  it("só verbal nunca é bloqueada", () => expect(impedimentoDasMaos(V, cheio, ["paladin"])).toBeNull());
  it("gestos pedem mão livre; arma sozinha deixa uma", () => {
    expect(impedimentoDasMaos(VS, cheio, ["paladin"])).toMatch(/mãos/);
    expect(impedimentoDasMaos(VS, eq("longsword"), ["paladin"])).toBeNull();
  });
  it("emblema no escudo serve de foco e cobre os gestos da mesma magia", () => {
    expect(impedimentoDasMaos(VSM, cheio, ["paladin"])).toMatch(/foco/);
    expect(impedimentoDasMaos(VSM, [...cheio, { itemId: "emblem", equipped: false }], ["paladin"])).toBeNull();
  });
  it("Conjurador de Guerra libera gestos com arma e escudo e mantém os requisitos materiais", () => {
    const talento = { id: "t1", tipo: "talento" as const, nome: "  Conjurador  de Guerra ", origem: "Mestre" };
    expect(temConjuradorDeGuerra([talento])).toBe(true);
    expect(temConjuradorDeGuerra([{ ...talento, tipo: "habilidade" }])).toBe(false);
    expect(impedimentoDasMaos(VS, cheio, ["paladin"], true)).toBeNull();
    expect(impedimentoDasMaos(VSM, cheio, ["paladin"], true)).toMatch(/material/);
    expect(impedimentoDasMaos(CARO, cheio, ["paladin"], true)).toMatch(/material/);
  });
  it("material com custo não é substituído por foco", () => {
    expect(CARO.custoso).toBe(true);
    expect(impedimentoDasMaos(CARO, [...cheio, { itemId: "emblem", equipped: false }], ["paladin"])).toMatch(/material/);
  });
});
