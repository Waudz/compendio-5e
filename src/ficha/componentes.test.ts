import { describe, expect, it } from "vitest";
import { componentesDe, impedimentoDasMaos } from "./componentes";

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
  it("material com custo não é substituído por foco", () => {
    expect(CARO.custoso).toBe(true);
    expect(impedimentoDasMaos(CARO, [...cheio, { itemId: "emblem", equipped: false }], ["paladin"])).toMatch(/material/);
  });
});
