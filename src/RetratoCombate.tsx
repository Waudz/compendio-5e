import {useConhecimento} from './compendio/conhecimento';
import {ImagemConhecida} from './compendio/RegistrosCampanha';
// Retrato padronizado do combate e dos encontros: quadrado, cantos levemente arredondados, imagem existente (ficha/catálogo) ou placeholder único.
import { Skull, Swords, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useAventureiros } from "./AventureirosContext";
import { useCapa, useFichas } from "./RegistrosContext";
import { estiloEnquadramento, juntar, separar } from "./imagem/enquadramento";
import { iconeDeCriatura } from "./ui/iconesDeEntidade";
import { rotuloTipoCriatura } from "./catalogue/sistemas/dnd5e-2014/rotulos";
import { imagemDoMonstro } from "./ficha/imagensCatalogo";
import { useVersaoCatalogo } from "./catalogue/campanha";
import { VisualizadorImagem } from "./imagem/VisualizadorImagem";

export type TipoRetrato = "personagem" | "npc" | "monstro" | "avulso";

/** Endereços temporários já assinados (valem 1 h): reaproveitá-los evita o ícone piscar a cada vez que o retrato volta à tela. */
const assinados = new WeakMap<object, Map<string, { url: string; ate: number }>>();
const doCache = (capa: object | null | undefined, caminho: string | null) => { const c = capa && caminho ? assinados.get(capa)?.get(caminho) : undefined; return c && c.ate > Date.now() ? c.url : null; };

/** Retrato enviado (`storage:<campanha>/<arquivo>`) vira um endereço temporário; os demais valores passam como estão. O enquadramento
 *  que viaja no fim da referência é preservado. */
export function useEnderecoDaImagem(src: string | null | undefined): string | null {
  const capa = useCapa();
  const partes = src?.startsWith("storage:") ? separar(src) : null;
  const guardado = partes ? partes.base.slice("storage:".length) : null;
  const [assinado, setAssinado] = useState<{ de: string; url: string } | null>(null);
  useEffect(() => {
    if (!guardado || !capa || doCache(capa, guardado)) return;
    let vivo = true;
    void capa.urlDe(guardado).then(r => {
      if (!r.ok) return;
      const mapa = assinados.get(capa) ?? new Map(); assinados.set(capa, mapa.set(guardado, { url: r.data, ate: Date.now() + 50 * 60_000 }));
      if (vivo) setAssinado({ de: guardado, url: r.data });
    }, () => { /* sem acesso: fica o ícone padrão */ });
    return () => { vivo = false; };
  }, [guardado, capa]);
  const pronto = doCache(capa, guardado) ?? (assinado?.de === guardado ? assinado.url : null);
  if (guardado) return pronto ? juntar(pronto, partes!.enquadramento) : null;
  return src ?? null;
}

/** Decorativo (o nome já aparece em texto ao lado): `alt` vazio. Se a imagem falhar ao carregar, cai no placeholder. */
export function RetratoQuadrado({ src, tipo = "avulso", tamanho = 44, icone, ampliar, prioridade }: { /** Imagem já na primeira tela: carrega sem esperar (sem lazy) e com prioridade. */ prioridade?: boolean; src?: string | null; tipo?: TipoRetrato; tamanho?: number; /** Substitui o ícone padrão quando não há imagem. */ icone?: LucideIcon; /** Nome exibido: torna a imagem clicável para ver a original em tela cheia. */ ampliar?: string }) {
  const [falhou, setFalhou] = useState(false), [aberta, setAberta] = useState(false), [carregada, setCarregada] = useState(false);
  const referencia = useEnderecoDaImagem(src);
  const { base: endereco, enquadramento } = referencia ? separar(referencia) : { base: null, enquadramento: null };
  useEffect(() => { setFalhou(false); setCarregada(false); }, [endereco]);
  const Icone = icone ?? (tipo === "monstro" ? Skull : tipo === "personagem" || tipo === "npc" ? UserRound : Swords);
  const visivel = !!endereco && !falhou;
  // sem imagem (ou sem acesso a ela) o visualizador fecha: nunca reaparece sozinho com outra
  useEffect(() => { if (!visivel) setAberta(false); }, [visivel]);
  const retrato = <span className="retrato-q" data-tipo={tipo} style={{ width: tamanho, height: tamanho }}>
    {visivel ? <img src={endereco} alt="" loading={prioridade ? "eager" : "lazy"} decoding="async" fetchPriority={prioridade ? "high" : undefined} className={carregada ? "carregada" : undefined} ref={el => { if (el?.complete && el.naturalWidth) setCarregada(true); }} onLoad={() => setCarregada(true)} style={estiloEnquadramento(enquadramento!)} onError={() => setFalhou(true)}/> : <span className="retrato-q-vazio" aria-hidden="true" data-testid="retrato-placeholder"><Icone size={Math.round(tamanho * 0.5)}/></span>}
  </span>;
  if (!ampliar || !visivel) return retrato;
  return <>
    <button type="button" className="retrato-ampliar" aria-label={`Ampliar imagem de ${ampliar}`} title="Ver imagem em tela cheia" onClick={() => setAberta(true)}>{retrato}</button>
    {aberta && <VisualizadorImagem src={endereco} titulo={ampliar} onFechar={() => setAberta(false)}/>}
  </>;
}

/** Retratos dos personagens da campanha, por id estável: a MESMA imagem da ficha (para quem pode lê-la) e, para os demais, a da
 *  apresentação publicada. Sem fonte ou sem imagem: mapa vazio. */
export function useRetratosPersonagens(campaignId: string | null): ReadonlyMap<string, string> {
  const fonte = useAventureiros(), fichas = useFichas();
  const [mapa, setMapa] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    if (!campaignId || (!fonte && !fichas)) { setMapa(new Map()); return; }
    let vivo = true;
    const publicos = fonte ? fonte.listar(campaignId).then(r => (r.ok ? r.data : []), () => []) : Promise.resolve([]);
    const dasFichas = fichas ? fichas.listar(campaignId).then(r => (r.ok ? r.data : []), () => []) : Promise.resolve([]);
    void Promise.all([publicos, dasFichas]).then(([p, f]) => {
      if (!vivo) return;
      const m = new Map(p.flatMap(x => (x.retratoUrl ? [[x.id, x.retratoUrl] as const] : [])));
      for (const x of f) if (x.retrato) m.set(x.id, x.retrato);   // a ficha é a origem do retrato
      setMapa(m);
    });
    return () => { vivo = false; };
  }, [fonte, fichas, campaignId]);
  return mapa;
}

/** Consulta o mesmo tipo de criatura usado pela ficha, inclusive definições da campanha e IDs antigos. */
export function RetratoDeCriatura({ id, src, tamanho, tipoCriatura, ampliar }: { ampliar?:string;id?: string; src?: string | null; tamanho?: number; tipoCriatura?: string }) {
  const versao = useVersaoCatalogo();
  const registro=useConhecimento().items.find(e=>e.category==='monster'&&e.systemId==='dnd5e-2014'&&(e.definitionId===id||e.imageDefinitionId===id));
  const [resolvido, setResolvido] = useState<{ id: string; versao: number; tipo: string }>();
  useEffect(() => {
    if (!id || tipoCriatura) return;
    let ativo = true;
    void import("./catalogue/contratos").then(m => m.monstroPorId(id)).then(m => {
      if (ativo && m) setResolvido({ id, versao, tipo: m.tipo });
    }, () => {});
    return () => { ativo = false; };
  }, [id, tipoCriatura, versao]);
  const tipo = tipoCriatura ?? (resolvido?.id === id && resolvido?.versao === versao ? resolvido.tipo : undefined);
  if(!src&&registro?.imagePath)return <ImagemConhecida path={registro.imagePath} framing={registro.framing} tamanho={tamanho??44} ampliar={ampliar}/>;
  return <RetratoQuadrado ampliar={ampliar} tipo="monstro" src={src ?? (id ? imagemDoMonstro(id) : undefined)} tamanho={tamanho}
    icone={tipo ? iconeDeCriatura(rotuloTipoCriatura(tipo)) : Swords}/>;
}
