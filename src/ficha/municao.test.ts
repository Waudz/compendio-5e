import { describe, expect, it } from "vitest";
import { municaoDaArma, municaoNoInventario } from "./municao";

describe("munição da arma", () => {
  it("liga cada arma de disparo à munição certa", () => {
    expect(municaoDaArma("longbow")).toBe("arrow");
    expect(municaoDaArma("light-crossbow")).toBe("crossbow-bolt");
    expect(municaoDaArma("sling")).toBe("sling-bullet");
    expect(municaoDaArma("dagger")).toBeNull();
  });
  it("soma os exemplares do inventário", () => {
    const inv = [{ id: "a", itemId: "arrow", quantity: 12 }, { id: "b", itemId: "arrow", quantity: 8 }, { id: "c", itemId: "crossbow-bolt", quantity: 5 }] as never;
    expect(municaoNoInventario({ inventory: inv }, "shortbow")?.total).toBe(20);
    expect(municaoNoInventario({ inventory: inv }, "light-crossbow")?.total).toBe(5);
  });
});
