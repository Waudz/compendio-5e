/** Ações do mestre sobre um registro, iguais na lista, na grade e no botão direito: Editar, Gerenciar conhecimento, as próprias
 *  da categoria e excluir. "Abrir", "nova aba" e "outro grupo" são do menu compartilhado dos cartões. */
import { useState, type ReactNode } from 'react';
import { FichaDoNpc } from '../npc/FichaDoNpc';
import { Backpack, Eye, EyeOff, FilePlus2, Users, Image as Imagem, Pencil, Trash2 } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { useModoJogador } from '../modoJogador';
import { useBancoDeNpcs, temFicha } from '../npc/estado';
import type { AcaoDeMenu } from '../ui/MenuDeAcoes';
import { Confirmar, type Confirmacao } from '../ui/Confirmar';
import { acaoDeLiberacao } from '../documentos/Liberacao';
import { ehRegistroDeDocumento } from './tiposDescoberta';
import type { TabSpec } from '../workspace';
import { avisarConhecimento, useConhecimento, type Conhecimento } from './conhecimento';
import { definirAparece, definirApareceCriatura } from './apareceParaJogadores';
import { JanelaDeConhecimento } from './GerenciarConhecimento';
import { JanelaDePosse, temPosse } from './PosseDaDescoberta';
import { JanelaDeImagensPadrao } from './imagensDaCampanha';
import { tipoDaDescoberta } from './tiposDescoberta';
import { EditorConhecimento, edicaoDe, garantirRegistro } from './RegistrosCampanha';
import { useAcoesDeFixar } from './fixados';
import { useAcaoDoInicio } from './locaisInicio';

export type AlvoDeAcoes = { titulo: string; entry?: Conhecimento; /** Criatura do catálogo ainda sem registro na campanha. */ criatura?: string };

export function useAcoesDoRegistro(onOpenContent: (s: TabSpec) => void) {
  const { active } = useCampaigns(), previa = useModoJogador().ativa, bancoDeNpcs = useBancoDeNpcs();
  const { api, items, refresh } = useConhecimento();
  const [aberta, setAberta] = useState<{ tipo: 'editar' | 'conhecimento' | 'ficha' | 'posse' | 'imagens'; id: string; foto?: File } | null>(null);
  const [falha, setFalha] = useState('');
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const mestre = active?.role === 'mestre' && !previa, acoesDeFixar = useAcoesDeFixar(), acaoDoInicio = useAcaoDoInicio();
  /** Uma criatura do catálogo ganha o registro SECRETO na primeira ação: nada é revelado nem muda no catálogo. */
  const com = async (alvo: AlvoDeAcoes, tipo: 'editar' | 'conhecimento') => {
    setFalha('');
    try {
      const id = alvo.entry?.registered === false || !alvo.entry ? await garantirRegistro(api!, active!.campaign.id, items, 'monster', alvo.criatura ?? alvo.entry!.definitionId!) : alvo.entry.id;
      refresh(); setAberta({ tipo, id });
    } catch (e) { setFalha(e instanceof Error ? e.message : 'Não foi possível abrir.'); }
  };
  const abrirDireto = (alvo: AlvoDeAcoes, tipo: 'editar' | 'conhecimento') => {
    if (alvo.entry && alvo.entry.registered !== false) { setFalha(''); setAberta({ tipo, id: alvo.entry.id }); } else void com(alvo, tipo);
  };
  const excluir = (alvo: AlvoDeAcoes) => {
    const e = alvo.entry!, criatura = e.category === 'monster';
    if (!api) return;
    setConfirmacao({ titulo: criatura ? 'Remover da campanha' : 'Excluir', acao: criatura ? 'Remover' : 'Excluir', perigo: true,
      texto: criatura ? `Remover ${alvo.titulo} desta campanha? A criatura continua no catálogo.` : `Excluir ${alvo.titulo}? Os registros relacionados serão preservados.`,
      fazer: () => { setFalha(''); return api.remove(active!.campaign.id, e.id, e.version).then(avisarConhecimento, erro => setFalha(erro instanceof Error ? erro.message : 'Não foi possível excluir. Recarregue a versão atual.')); } });
  };
  const companheiro = (e: Conhecimento) => {
    if (!api) return;
    const atual = e.fields?.companion === 'sim';
    if (!atual && !temFicha(e)) {
      setConfirmacao({ titulo: 'Criar ficha primeiro', acao: 'Criar ficha', texto: `${e.title} não tem ficha. Um companheiro precisa de ficha (de personagem, de criatura ou personalizada). Criar agora?`, fazer: async () => { setAberta({ tipo: 'ficha', id: e.id }); } });
      return;
    }
    setFalha('');
    void api.save(active!.campaign.id, e.id, e.version, { ...edicaoDe(e), fields: { ...e.fields, companion: atual ? '' : 'sim' } }).then(avisarConhecimento, erro => setFalha(erro instanceof Error ? erro.message : 'Não foi possível salvar. Recarregue a versão atual.'));
  };
  /** Criatura: mostrar ou ocultar dos jogadores num gesto (cria o registro secreto antes, se ainda não houver). */
  const alternarCriatura = async (alvo: AlvoDeAcoes) => {
    setFalha('');
    try {
      let atual = alvo.entry && alvo.entry.registered !== false ? alvo.entry : undefined;
      if (!atual) { const id = await garantirRegistro(api!, active!.campaign.id, items, 'monster', alvo.criatura ?? alvo.entry!.definitionId!); atual = (await api!.list(active!.campaign.id)).find(x => x.id === id); }
      if (atual) await definirApareceCriatura(api!, active!.campaign.id, atual, !atual.visible);
    } catch (e) { setFalha(e instanceof Error ? e.message : 'Não foi possível alterar.'); }
  };
  const acoesDe = (alvo: AlvoDeAcoes): AcaoDeMenu[] => {
    const e = alvo.entry, fixar = acoesDeFixar(e);
    if (!mestre || !api || (!e && !alvo.criatura)) return fixar;
    const registrado = !!e && e.registered !== false;
    return [
      ...fixar,
      ...(registrado ? acaoDoInicio(e!.id, e!.category) : []),
      { rotulo: 'Editar', icone: Pencil, acao: () => abrirDireto(alvo, 'editar') },
      // documento só tem Liberado / Não liberado; os demais registros mantêm o conhecimento
      ...(e && ehRegistroDeDocumento(e) ? acaoDeLiberacao(api, active!.campaign.id, e, setFalha) : [e?.category === 'npc' || e?.category === 'location' || e?.category === 'organization' ? { rotulo: e.visible ? 'Ocultar dos jogadores' : 'Mostrar aos jogadores', icone: e.visible ? EyeOff : Eye, acao: () => { setFalha(''); definirAparece(api!, active!.campaign.id, e, !e.visible).catch(erro => setFalha(erro instanceof Error ? erro.message : 'Não foi possível alterar.')); } }
        : (e?.category === 'monster' || (!e && alvo.criatura)) ? { rotulo: e?.visible ? 'Ocultar dos jogadores' : 'Mostrar aos jogadores', icone: e?.visible ? EyeOff : Eye, acao: () => { void alternarCriatura(alvo); } }
        : { rotulo: 'Gerenciar conhecimento', icone: Eye, acao: () => abrirDireto(alvo, 'conhecimento') }]),
      ...(e?.category === 'npc' && bancoDeNpcs ? [{ rotulo: temFicha(e) ? 'Gerenciar ficha' : 'Adicionar ficha', icone: FilePlus2, acao: () => setAberta({ tipo: 'ficha' as const, id: e.id }) }] : []),
      // companheiro do grupo: só NPC com ficha (de personagem, de criatura ou própria); sem ficha, o app pede para criá-la antes
      ...(e?.category === 'npc' && registrado ? [{ rotulo: e.fields?.companion === 'sim' ? 'Remover de companheiros' : 'Marcar como companheiro', icone: Users, acao: () => companheiro(e) }] : []),
      ...(registrado && temPosse(e!) ? [{ rotulo: ehRegistroDeDocumento(e!) ? 'Gerenciar posse' : 'Entregar ou gerenciar posse', icone: Backpack, acao: () => setAberta({ tipo: 'posse' as const, id: e!.id }) }] : []),
      ...(registrado && e!.category === 'discovery' ? [{ rotulo: 'Gerenciar imagens', icone: Imagem, acao: () => setAberta({ tipo: 'imagens' as const, id: e!.id }) }] : []),
      ...(registrado ? [{ rotulo: e!.category === 'monster' ? 'Remover da campanha' : 'Excluir', icone: Trash2, perigo: true, acao: () => excluir(alvo) }] : []),
    ];
  };
  const entry = aberta ? items.find(x => x.id === aberta.id) : undefined;
  const janelas: ReactNode = <>
    {aberta?.tipo === 'conhecimento' && <JanelaDeConhecimento id={aberta.id} onFechar={() => setAberta(null)}/>}
    {aberta?.tipo === 'editar' && entry && <EditorConhecimento entry={entry} category={entry.category} fotoInicial={aberta.foto} onDone={() => { setAberta(null); refresh(); }}/>}
    {aberta?.tipo === 'ficha' && entry && <FichaDoNpc entry={entry} onFechar={() => setAberta(null)} onOpenContent={onOpenContent}/>}
    {aberta?.tipo === 'imagens' && entry && <JanelaDeImagensPadrao tipoInicial={tipoDaDescoberta(entry)} onUsar={foto => setAberta({ tipo: 'editar', id: entry.id, foto })} onFechar={() => setAberta(null)}/>}
    {aberta?.tipo === 'posse' && <JanelaDePosse id={aberta.id} onFechar={() => setAberta(null)}/>}
    {confirmacao && <Confirmar {...confirmacao} onFechar={() => setConfirmacao(null)}/>}
  </>;
  return { acoesDe, janelas, falha };
}
