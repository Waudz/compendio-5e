import { afterEach, expect, it, vi } from "vitest";
import { compartilharLeituras, esquecerTudo } from "./leituras";

afterEach(() => { esquecerTudo(); vi.useRealTimers(); });

it("limita a espera de quem compartilha uma leitura e permite tentar novamente", async () => {
  vi.useFakeTimers();
  const buscar = vi.fn<typeof fetch>()
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValueOnce(new Response("[]"));
  const ler = compartilharLeituras(buscar);
  const url = "https://teste.invalid/rest/v1/rpc/codex_list";
  const tentativas = Promise.allSettled([ler(url), ler(url)]);
  await vi.advanceTimersByTimeAsync(15_000);
  expect((await tentativas).map(x => x.status)).toEqual(["rejected", "rejected"]);
  expect(buscar.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(await (await ler(url)).text()).toBe("[]");
  expect(buscar).toHaveBeenCalledTimes(2);
});

it("mantém as listas pesadas em oito sessões durante uma alteração de combate", async () => {
  const url = "https://teste.invalid/rest/v1/rpc/codex_list";
  const combate = "https://teste.invalid/rest/v1/campaign_combats";
  const payload = JSON.stringify([{ id: "campanha", descricao: "a".repeat(4096) }]);
  const buscar = vi.fn<typeof fetch>().mockImplementation(async () => new Response(payload));
  const ler = compartilharLeituras(buscar);
  const clientes = ["mestre", ...Array.from({ length: 7 }, (_, i) => `jogador-${i + 1}`)]
    .map(nome => new Headers({ authorization: `Bearer ${nome}` }));
  const carregar = (fetcher: typeof fetch) => Promise.all(clientes.flatMap(headers => [fetcher(url, { headers }), fetcher(url, { headers })]));
  await carregar(buscar);
  await carregar(buscar);
  expect(buscar.mock.calls).toHaveLength(32);
  expect(buscar.mock.calls.length * new TextEncoder().encode(payload).length).toBe(132160);
  buscar.mockClear();
  await carregar(ler);
  await ler(combate, { method: "PATCH", headers: clientes[0] });
  await carregar(ler);
  const respostas = buscar.mock.calls.filter(([endereco]) => endereco === url);
  expect(respostas).toHaveLength(8);
  expect(respostas.length * new TextEncoder().encode(payload).length).toBe(33040);
});
