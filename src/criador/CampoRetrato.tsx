// Retrato ÚNICO do personagem: envio de arquivo do aparelho ou endereço, com o editor compartilhado de enquadramento. O arquivo ORIGINAL
// é enviado inteiro para o bucket privado `campaign-assets`; o enquadramento vai junto da referência e pode ser refeito quando quiser.
// O mesmo valor serve à ficha, à apresentação pública, ao Início, a Personagens, à Iniciativa e aos Encontros.
import { useEffect, useState } from "react";
import { CAPA_TIPOS, validarCapa } from "../capa";
import { retratoValido } from "../fichas";
import { EditorEnquadramento } from "../imagem/EditorEnquadramento";
import { juntar, separar, type Enquadramento } from "../imagem/enquadramento";
import { useRetratoDoRegistro } from "../npc/RetratoDoNpc";
import { useCapa } from "../RegistrosContext";
import { RetratoQuadrado, useEnderecoDaImagem } from "../RetratoCombate";
import { SeletorRetrato } from "../ui/SeletorRetrato";

const PREVIAS = [96, 56, 36];
const NOTA = "A imagem original é preservada: você pode refazer o enquadramento depois.";

export function CampoRetrato({ valor, campaignId, onChange, rotulo = "Retrato do personagem" }: { rotulo?: string; valor: string; campaignId: string; onChange: (v: string) => void }) {
  const capa = useCapa(), npc = useRetratoDoRegistro();   // ficha de NPC: a imagem é a do registro no Compêndio
  const [arquivo, setArquivo] = useState<File | null>(null), [urlArquivo, setUrlArquivo] = useState<string | null>(null), [ajustando, setAjustando] = useState(false);
  const [enviando, setEnviando] = useState(false), [erro, setErro] = useState<string | null>(null);
  const daFicha = useEnderecoDaImagem(retratoValido(valor) ? separar(valor).base : null);
  const enderecoAtual = npc?.imagem ? separar(npc.imagem).base : daFicha;
  const atual = npc?.imagem ?? (retratoValido(valor) ? valor : null);
  const falha = (e: unknown) => setErro(e instanceof Error ? e.message : "Não foi possível salvar o retrato.");
  useEffect(() => {
    if (!arquivo || typeof URL.createObjectURL !== "function") { setUrlArquivo(null); return; }
    const u = URL.createObjectURL(arquivo); setUrlArquivo(u); return () => URL.revokeObjectURL(u);
  }, [arquivo]);
  const escolher = (f: File | undefined) => {
    if (!f) return;
    const problema = validarCapa(f); if (problema) { setErro(problema); return; }
    setErro(null); setArquivo(f);
  };
  const enviar = async (e: Enquadramento) => {
    if (!arquivo || !capa) return;
    setEnviando(true); setErro(null);
    if (npc) {
      try { await npc.enviar(arquivo, e); setArquivo(null); } catch (x) { falha(x); }
      setEnviando(false); return;
    }
    const r = await capa.enviar(campaignId, arquivo);
    setEnviando(false);
    if (!r.ok) { setErro(r.error); return; }
    onChange(juntar(`storage:${r.data}`, e)); setArquivo(null);
  };
  const endereco = valor.startsWith("storage:") ? "" : separar(valor).base;
  return <div className="campo-retrato" role="group" aria-label={rotulo}>
    <SeletorRetrato rotulo="Retrato" rotuloDoArquivo="Arquivo do retrato" accept={CAPA_TIPOS.join(",")} desabilitado={!capa} temImagem={!!(valor || npc?.imagem)}
      imagem={<RetratoQuadrado tipo="personagem" tamanho={160} src={atual}/>} onArquivo={escolher}
      onEnquadrar={atual && enderecoAtual ? () => { setErro(null); setAjustando(true); } : undefined}
      onRemover={() => { setErro(null); if (npc?.imagem) void npc.remover().then(() => onChange(""), falha); else onChange(""); }}/>
    <div className="campo-retrato-acoes">
      <p className="muted">{capa ? "JPEG, PNG ou WebP de até 5 MB. Há um único retrato por personagem, visto pela campanha." : "O envio de arquivos exige conta na campanha. Use um endereço de imagem abaixo."}</p>
      {!npc && <details><summary>Usar um endereço de imagem</summary>
        <label>Endereço https da imagem<input aria-label="Endereço do retrato" type="url" inputMode="url" placeholder="https://" value={endereco} maxLength={2000} onChange={e => onChange(e.target.value.trim())}/></label></details>}
      {valor && !retratoValido(valor) && <p role="alert" className="notice err">O endereço deve começar com https:// e não ter espaços.</p>}
      {erro && !arquivo && <p role="alert" className="notice err">{erro}</p>}
    </div>
    {arquivo && urlArquivo && <EditorEnquadramento titulo="Enquadrar retrato" src={urlArquivo} proporcao={1} previas={PREVIAS} ocupado={enviando} erro={erro} nota={NOTA} confirmar="Usar esta imagem"
      onConfirmar={e => void enviar(e)} onCancelar={() => { setArquivo(null); setErro(null); }}/>}
    {ajustando && enderecoAtual && <EditorEnquadramento titulo="Ajustar enquadramento do retrato" src={enderecoAtual} inicial={separar(atual ?? "").enquadramento} proporcao={1} previas={PREVIAS} nota={NOTA}
      onConfirmar={e => { if (npc?.imagem) void npc.enquadrar(e).catch(falha); else onChange(juntar(valor, e)); setAjustando(false); }} onCancelar={() => setAjustando(false)}/>}
  </div>;
}
