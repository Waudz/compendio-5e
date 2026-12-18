// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aoVoltarParaAJanela } from "./aoVoltarParaAJanela";

describe("aoVoltarParaAJanela", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-18T12:00:00Z")); });
  afterEach(() => vi.useRealTimers());

  it("relê na primeira volta e ignora voltas seguidas dentro do intervalo", () => {
    const ler = vi.fn(), desfazer = aoVoltarParaAJanela(ler, 30_000);
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("focus"));
    vi.advanceTimersByTime(10_000);
    window.dispatchEvent(new Event("focus"));
    expect(ler).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(25_000);
    window.dispatchEvent(new Event("focus"));
    expect(ler).toHaveBeenCalledTimes(2);
    desfazer();
  });

  it("não relê depois de desfeito", () => {
    const ler = vi.fn();
    aoVoltarParaAJanela(ler)();
    window.dispatchEvent(new Event("focus"));
    expect(ler).not.toHaveBeenCalled();
  });
});
