/** Contrato da projeção autorizada: tipos do conhecimento da campanha (extraídos de conhecimento.tsx, sem mudança de comportamento). */
import type { InventarioDeNpc, ItemDeNpc } from "../npc/InventarioNpc";
import type { ChaveMoeda } from "../moedas/moedas";
import type { Deposito, EntradaDeColeta, EntradaDeLoot, LoteDeNegocio, Negocio, Preco } from "../npc/Comercio";
import type { BlocoTexto } from "../inicio";
import type { Secao } from "./ficha";
import type { LinhaDefinicao, TipoDefinicao } from "./definicoes";
import type { EstadoVitalidade, LinhaVida, NovaFichaDeNpc, PatchVida, PedidoDeFicha } from "../npc/estado";

/** Contrato da projeção autorizada. Nunca carrega notes/meta privados para filtrar no cliente. */
/** `npc`: o destinatário é um NPC sem ficha de personagem (0100); o inventário dele recebe a entrega. */
export type PedidoDeDistribuicao = { itens: { personagem: string; npc?: boolean; definicao: string; quantidade: number; mask: Mascara | null }[]; moedas: { personagem: string; npc?: boolean; moedas: Partial<Record<ChaveMoeda, number>> }[] };
export type LoteDeTransferencia = { de: string; para: string; linhas: { item: string; quantidade: number }[]; moedas?: Partial<Record<ChaveMoeda, number>> };
export type CodexCategoria =
  | "npc"
  | "location"
  | "organization"
  | "discovery"
  | "monster"
  | "item";
export type Conhecimento = {
  id: string;
  category: CodexCategoria;
  systemId: string;
  title: string;
  description?: BlocoTexto[];
  version: number;
  /** Existência publicada para os jogadores. Na projeção do jogador é sempre verdadeiro. */
  visible: boolean;
  /** Chaves reveladas; só o mestre recebe. */
  revealed?: string[];
  /** Nível escolhido pelo mestre (0026); só o mestre recebe. */
  knowledgeLevel?: import("./niveis").Nivel | import("./niveis").NivelAntigo;
  /** Objeto de inventário que uma Descoberta representa (0026); só o mestre recebe. */
  objectDefinitionId?: string;
  /** Marca do exemplar que a Descoberta representa (0027); só o mestre recebe. */
  objectInstance?: string;
  /** Imagem padrão de outro tipo escolhida como capa, ou 'nenhuma' (0027). */
  coverType?: string;
  /** Capa enviada para um mapa (o arquivo em `imagePath` é o mapa) e capa herdada de um item do catálogo (0027). */
  coverPath?: string;
  coverItem?: string;
  /** Falso na referência secreta criada apenas para um vínculo; só o mestre recebe. */
  registered?: boolean;
  /** Para o jogador, presente somente com a identificação completa. */
  definitionId?: string;
  instanceId?: string;
  imagePath?: string;
  imageDefinitionId?: string;
  secret?: string;
  /** Ficha de combate de um NPC (definição de criatura); só o mestre recebe. */
  combatDefinitionId?: string;
  /** O NPC tem ficha de personagem com o mesmo ID (0022); só o mestre recebe. */
  characterSheet?: boolean;
  /** Estado vital do NPC (0022). O jogador só o recebe quando revelado ('desconhecido' é diferente de não revelado). */
  vitalStatus?: EstadoVitalidade;
  fields?: Record<string, string>;
  sheet?: Secao[];
  relatedTerms?: string[];
  framing?: import("../imagem/enquadramento").Enquadramento;
};
export type EdicaoConhecimento = Pick<
  Conhecimento,
  "category" | "systemId" | "title" | "description" | "definitionId" | "instanceId" | "imagePath" | "secret" | "fields" | "sheet" | "framing" | "registered"
>;
export type Divulgacao = {
  visible: boolean;
  revealed: string[];
  /** Guardado com a 0026; sem ela, o nível é deduzido do que está liberado. */
  level?: import("./niveis").Nivel;
  /** Categoria do registro, para traduzir o nível num banco sem a 0050. */
  category?: CodexCategoria;
  /** Vínculos do próprio registro: id do vínculo -> revelado. */
  links?: Record<string, boolean>;
  /** Seções atuais da definição, quando o servidor está desatualizado. */
  sheet?: Secao[];
};
export type NovoVinculo = { kind: string; label: string; inverse: string; revealed?: boolean; /** Cargo ou função em texto livre (0024). */ role?: string };
/** Naturalidade (`originates`) e residência (`resident`) de um personagem de jogador: vínculos de verdade (0024). */
export type LugarDoPersonagem = { kind: "originates" | "resident"; locationId: string; title?: string };
export type Previa = { entry: Conhecimento | null; links: CodexLink[] };
export type CodexAviso = {
  id: number;
  entry_id: string;
  is_new: boolean;
  read_at: string | null;
  created_at: string;
};
/** 0075: uma mudança de quantidade (moeda ou exemplar) no histórico consolidado. */
export type OrigemDoMovimento = "compra" | "venda" | "recompensa" | "transferencia" | "consumo" | "ajuste";
export type Movimentacao = { id: number; alvoTipo: "ficha" | "npc" | "recipiente"; alvoId: string; alvoNome: string; ator: string | null; origem: OrigemDoMovimento; texto: string; tipo: "moeda" | "item"; chave: string; item: ItemDeNpc | null; delta: number; antes: number; depois: number; em: string };
export type FiltroDeMovimentacoes = { alvo?: string; tipo?: "moeda" | "item"; origem?: OrigemDoMovimento; desde?: string; antesDe?: number; limite?: number };
/** Aparência da variação escolhida na linha da venda (0075): só nome, descrição e imagem do exemplar entregue. */
export type AparenciaDaLinha = { customName?: string; description?: string; imageId?: string };
export type ComercioPorOfertas = { id: string; nome: string; financeiro: string | null; version: number; vinculos: string[] };
export type OfertaDoInventario = { unlimited?:boolean; exemplar: ItemDeNpc; oferta: string | null; valor: number | null; moeda: Preco["u"] | null };
export type OrigemComercial = { id: string; nome: string; itens: OfertaDoInventario[] };
export type EdicaoDeOferta = { origem: string; exemplar: string; disponivel: boolean; valor: number | null; moeda: Preco["u"] | null };
export interface ApiComercial {
  listar(cid: string, registro: string | null): Promise<ComercioPorOfertas[] | undefined>;
  inventarios(cid: string, id: string): Promise<OrigemComercial[]>;
  salvar(cid: string, dados: Omit<ComercioPorOfertas, "id"> & { id: string | null }): Promise<string>;
  ofertar(cid: string, comercio: ComercioPorOfertas, linhas: EdicaoDeOferta[]): Promise<void>;
  vender(cid: string, comercio: ComercioPorOfertas, destino: string, linhas: { oferta: string; quantidade: number; valor?: number; moeda?: Preco["u"] }[], pagar: boolean, operacao: string): Promise<void>;
}
export type CodexLink = {
  id: string;
  targetId: string;
  title: string;
  category: CodexCategoria | "character";
  kind: string;
  relation: string;
  outgoing: boolean;
  revealed?: boolean;
  role?: string;
};
export type NotificationFeed={items:(CodexAviso&{title:string;category:CodexCategoria})[];unread:number;discoveries:number};
export type EdicaoVinculos = { referencias?:{token:string;data:EdicaoConhecimento}[]; estado?:{anterior:EstadoVitalidade;valor:EstadoVitalidade}; cargos?: { id: string; role: string }[]; remover: string[]; adicionar: { source: string | null; target: string | null; relation: NovoVinculo }[] };
/** Aparência de um item ainda não identificado. `base` leva só o que é mundano (ataque, dano, CA). */
export type Mascara = { nome: string; /** Propriedades deste exemplar (0054). */ sintonia?: boolean; raridade?: string; efeitos?: string; descricao?: string; peso?: number; base?: { categoria: string; arma?: unknown; armadura?: unknown; imagem?: string }; baseItemId?: string; /** Entrega já identificada, só com a base (0028). */ identificado?: boolean; /** Personalização do exemplar identificado (0053). */ customName?: string; description?: string; /** Aparência própria do exemplar: imagem da galeria do item (0035). */ imageId?: string };
/** O que a gravação de uma Descoberta faz junto, na mesma transação (0027). */
export type ExtraDeDescoberta = {
  coverType?: string | null;
  coverPath?: string | null;
  coverItem?: string | null;
  /** Autor, destinatário ou criador escolhido entre os registros; `null` desfaz. */
  people?: Partial<Record<'author' | 'recipient' | 'creator', string | null>>;
  object?: { definitionId: string; baseId?: string; definition: unknown; sheet: Secao[] };
  give?: { character: string; mask?: Mascara; operation: string };
  /** Marca um exemplar que já está num inventário, sem criar outro. */
  attach?: { holder: string; instance: string };
};
export type ObjetoDeDescoberta = { objectId?: string; definitionId?: string; entryId: string; title: string; type?: string; coverType?: string; coverPath?: string; coverItem?: string; imagePath?: string; framing?: import("../imagem/enquadramento").Enquadramento };
/** O documento como se lê: nunca traz as observações privadas do mestre. */
export type Documento = { entryId: string; objectId?: string; definitionId?: string; title: string; type: string; content?: BlocoTexto[]; people?: Partial<Record<'author' | 'recipient' | 'creator', string>>;
  coverType?: string; coverPath?: string; coverItem?: string; imagePath?: string; framing?: import("../imagem/enquadramento").Enquadramento; released: boolean; /** Nome de quem está com o exemplar, quando alguém está. */ owner?: string; /** Quem está com o exemplar (o jogador só vê os próprios personagens). */ holders: string[] };
export type VinculoDeDiario = { entryId: string; diaryId: string; entryTitle: string; diaryTitle: string };
export type ImagemDaGaleria = { id: string; tipo: string; /** Presente nas imagens de item do catálogo (0035). */ itemId?: string; name: string; image: string; isDefault: boolean };
/** Imagem de item entregue a quem a possui: sem nome, sem galeria. `itemId` aparece quando é o padrão do item pedido. */
export type ImagemDeItem = { id: string; itemId?: string; image: string };
export interface CodexApi {
  /** Documentos legíveis por quem pergunta (0029): liberados, os que estão com os próprios personagens e, para o mestre, todos. */
  documentos?(cid: string): Promise<Documento[] | null>;
  liberarDocumento?(cid: string, entryId: string, liberado: boolean): Promise<void>;
  /** O personagem pega um documento liberado e sem dono. */
  pegarDocumento?(cid: string, entryId: string, characterId: string, operation: string): Promise<void>;
  /** Autoria, exemplar, imagens padrão, conhecimento de itens, identificação e sintonização (0027). Falso enquanto não aplicada. */
  itens?(): Promise<boolean>;
  /** 0028: o jogador acrescenta itens mágicos; entrega e loot levam base e imagem. */
  itensAbertos?(): Promise<boolean>;
  salvarDescoberta?(cid: string, id: string | null, version: number, data: EdicaoConhecimento, extra: ExtraDeDescoberta): Promise<string>;
  /** Entrega ou move o exemplar da Descoberta para um personagem ou NPC. */
  moverObjeto?(cid: string, entryId: string, destino: string, mask: Mascara | null, operation: string): Promise<void>;
  /** Marca um exemplar que já está num inventário como o objeto da Descoberta, sem criar cópia. */
  marcarObjeto?(cid: string, entryId: string, holderId: string, instanceId: string): Promise<void>;
  objetos?(cid: string): Promise<ObjetoDeDescoberta[]>;
  imagensPadrao?(cid: string): Promise<Record<string, string>>;
  /** Só o mestre: leva para o Storage as imagens que ainda estão em texto no banco (0068). Devolve quantas mudaram. */
  moverImagensAntigas?(cid: string): Promise<number>;
  definirImagemPadrao?(cid: string, tipo: string | null, imagem: string | null): Promise<void>;
  bancoDeGalerias?(): Promise<boolean>;
  galeria?(cid: string): Promise<ImagemDaGaleria[]>;
  adicionarAGaleria?(cid: string, tipo: string, nome: string, imagem: string, padrao: boolean): Promise<void>;
  renomearNaGaleria?(cid: string, id: string, nome: string): Promise<void>;
  padraoDaGaleria?(cid: string, tipo: string, id: string | null): Promise<void>;
  removerDaGaleria?(cid: string, id: string): Promise<void>;
  /** 0035: galeria por item do catálogo e aparência do exemplar. */
  bancoDeGaleriasDeItens?(): Promise<boolean>;
  adicionarImagemDeItem?(cid: string, itemId: string, nome: string, imagem: string, padrao: boolean): Promise<string>;
  padraoDeItem?(cid: string, itemId: string, id: string | null): Promise<void>;
  imagensDeItens?(cid: string, itens: string[], ids: string[]): Promise<ImagemDeItem[]>;
  itensConhecidos?(cid: string): Promise<string[]>;
  definirItemConhecido?(cid: string, definitionId: string, conhecido: boolean): Promise<void>;
  /** Distribui loot (Descoberta, item ou moeda) a um personagem ou NPC: entrega no inventário e marca a linha numa só transação. */
  distribuirLoot?(cid: string, pedido: { encontroId: string; linhaId: string; destino: string; quantidade: number; mask: Mascara | null; operacao: string; versao: number }): Promise<{ encounterVersion: number }>;
  /** Ajusta o nome e a descrição aparentes depois da entrega. */
  alterarAparencia?(cid: string, token: string, nome: string, descricao: string): Promise<void>;
  /** Objeto de inventário de uma Descoberta e vínculos com o Diário (0026). */
  definirObjeto?(cid: string, id: string, version: number, definitionId: string | null): Promise<void>;
  vinculosDeDiario?(cid: string): Promise<VinculoDeDiario[]>;
  vincularDiario?(cid: string, entryId: string, diaryId: string, ligado: boolean): Promise<void>;
  edicaoAtomica?(): Promise<boolean>;
  /** Nível guardado, Rumor, nome conhecido, objeto e Diário de Descobertas (0026). Falso enquanto não aplicada. */
  compendio?(): Promise<boolean>;
  /** Migração 0049: o conhecimento de uma criatura pode liberar blocos da ficha de jogo. */
  conhecimentoDeCriaturas?(): Promise<boolean>;
  /** Avisa quando o mestre muda o conhecimento em outro aparelho. */
  assinarMudancas?(cid: string, aoMudar: () => void): () => void;
  /** Inventário e moedas de NPC (0025), só do mestre. */
  bancoDeComercio?(): Promise<boolean>;
  /** Por dono (NPC) ou por local; os dois caminhos leem as mesmas linhas, então o estoque é um só. */
  servicosComerciais?: {
    avancado():Promise<boolean>;
    preparar(cid:string,id:string):Promise<string>;
    importar(cid:string,d:Deposito,modelo:ReturnType<typeof import('../npc/modelosComerciais').prepararModelo>):Promise<void>;
    excluir(cid:string,d:Deposito):Promise<void>;
    ilimitado(cid:string,id:string,oferta:string,valor:boolean):Promise<void>;
    excluirComercio(cid:string,c:ComercioPorOfertas):Promise<void>;
    disponivel(): Promise<boolean>;
    criar(cid:string, dados:{noteId:string|null;name:string;locationId:string|null;items:ItemDeNpc[];prices:Deposito["prices"];services:import('../npc/modelosComerciais').Servico[];unlimited:string[];image:string|null}):Promise<string>;
    salvar(cid:string,d:Deposito,services:import('../npc/modelosComerciais').Servico[],unlimited:string[]):Promise<void>;
    cobrar(cid:string,d:Deposito,servico:string,preco:import('../npc/Comercio').Preco,linhas:{character:string;quantity:number}[],operacao:string):Promise<void>;
  };
  depositos?(cid: string, noteId: string | null, locationId?: string): Promise<Deposito[]>;
  /** Todos os armazenamentos da campanha (para vincular um já existente). */
  comercioPorOfertas?: ApiComercial;
  entregaComercial?: {
    disponivel: () => Promise<boolean>;
    /** 0073: NPC acompanhante pode pagar, troco sem electro/platina e "Pagou…" no histórico. Falso enquanto não aplicada. */
    v0073?: () => Promise<boolean>;
    /** 0075: variação por linha e histórico consolidado. Falso enquanto não aplicada. */
    v0075?: () => Promise<boolean>;
    entregar: (cid: string, origem: { comercio?: string; storage?: string; version: number }, linhas: { item: string; destino: string; quantidade: number; tipo?: "produto" | "consumo" | "servico" | "levar"; aparencia?: AparenciaDaLinha }[], operacao: string, pagamentos: { pagador: string; valor: number; moeda: string }[]) => Promise<void>;
  };
  /** 0075: histórico consolidado de movimentações (o mestre vê tudo; o jogador, as próprias fichas). */
  movimentacoes?: { disponivel: () => Promise<boolean>; listar: (cid: string, filtro: FiltroDeMovimentacoes) => Promise<Movimentacao[]> };
  inventarioDosLocais?(): Promise<boolean>;
  todosOsDepositos?(cid: string): Promise<Deposito[]>;
  /** 0040: religar o NPC e o local de um armazenamento já criado, e coletar de um recipiente na recompensa de um encontro. Falso enquanto não aplicada. */
  armazenamentos?(): Promise<boolean>;
  vincularDeposito?(cid: string, id: string, noteId: string | null, locationId: string | null): Promise<void>;
  coletarDoDeposito?(cid: string, id: string, alvo: { item?: string; moeda?: string }, quantidade: number, operacao: string, encontro: { id: string; versao: number; nome: string }): Promise<{ items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; version: number; encounterVersion: number }>;
  /** 0062: imagem própria do recipiente (data URL; nulo remove). */
  imagemDoDeposito?(cid: string, id: string, imagem: string | null): Promise<void>;
  salvarDeposito?(cid: string, id: string | null, noteId: string | null, dados: { nome: string; tipo: Deposito["kind"]; local: string | null }): Promise<string | void>;
  conteudoDoDeposito?(cid: string, deposito: Deposito, items: ItemDeNpc[], prices: Deposito["prices"]): Promise<void>;
  excluirDeposito?(cid: string, id: string): Promise<void>;
  guardador?(cid: string, id: string): Promise<Pick<InventarioDeNpc, "items" | "coins">>;
  negociar?(cid: string, negocio: Negocio, operacao: string): Promise<void>;
  /** 0041: venda, compra, transferência, distribuição de loot e coleta em lote, cada uma numa só transação. Falso enquanto não aplicada. */
  movimentacao?(): Promise<boolean>;
  negociarEmLote?(cid: string, lote: LoteDeNegocio, operacao: string): Promise<void>;
  /** 0060: o mestre move itens e moedas entre quaisquer personagens, NPCs e recipientes numa só transação. Falso enquanto não aplicada. */
  transferenciaTotal?(): Promise<boolean>;
  transferirTudo?(cid: string, lote: LoteDeTransferencia, operacao: string): Promise<void>;
  distribuirLote?(cid: string, pedido: { encontroId: string; entradas: EntradaDeLoot[]; versao: number }): Promise<{ encounterVersion: number }>;
  distribuirRecipientes?(): Promise<boolean>;
  /** 0047: o inventário de um local pode ser vinculado a um encontro. */
  inventarioDeLocalEmEncontros?(): Promise<boolean>;
  distribuirOrigens?(cid: string, pedido: { encontroId: string; entradas: EntradaDeLoot[]; versao: number; operacao: string }): Promise<{ encounterVersion: number }>;
  coletarLoteDoDeposito?(cid: string, id: string, entradas: EntradaDeColeta[], encontro: { id: string; versao: number }): Promise<{ items: ItemDeNpc[]; coins: InventarioDeNpc["coins"]; version: number; encounterVersion: number }>;
  inventarioNpc?(): Promise<boolean>;
  /** 0074: inventário do grupo (um recipiente da campanha que todos os membros veem). */
  grupo?: import("../grupo/tipos").ApiDoGrupo;
  lerInventarioNpc?(cid: string, noteId: string): Promise<InventarioDeNpc>;
  salvarInventarioNpc?(cid: string, noteId: string, version: number, items: InventarioDeNpc["items"], coins: InventarioDeNpc["coins"]): Promise<InventarioDeNpc>;
  /** Entrega a um personagem; não existe retirada sem destino. */
  retirarDoNpc?(cid: string, noteId: string, alvo: { item?: string; moeda?: string }, quantidade: number, operacao: string, personagem: string): Promise<InventarioDeNpc>;
  /** Coleta de loot: retira do NPC e grava a recompensa no encontro numa única transação. */
  coletarDoNpc?(cid: string, noteId: string, alvo: { item?: string; moeda?: string }, quantidade: number, operacao: string, encontro: { id: string; versao: number; nome: string }): Promise<InventarioDeNpc & { encounterVersion: number }>;
  /** Cargos, hierarquia de locais e naturalidade/residência dos personagens (0024). Falso enquanto não aplicada. */
  identidade?(): Promise<boolean>;
  lugares?(cid: string, characterId: string): Promise<LugarDoPersonagem[]>;
  definirLugar?(cid: string, characterId: string, kind: LugarDoPersonagem["kind"], locationId: string | null): Promise<void>;
  salvarEdicao?(cid: string, id: string | null, version: number, data: EdicaoConhecimento, links: EdicaoVinculos): Promise<string>;
  links(cid: string, id: string): Promise<CodexLink[]>;
  link(cid: string, source: string, target: string, relation: NovoVinculo): Promise<string>;
  unlink(cid: string, id: string): Promise<void>;
  feed(cid: string): Promise<NotificationFeed>;
  seenAll(cid:string,through:number,signal:AbortSignal):Promise<void>;
  list(cid: string): Promise<Conhecimento[]>;
  /** Carimbo barato do que `list` devolveria (0072): igual ao anterior = nada mudou, a lista grande não precisa vir de novo. null = banco sem a 0072. */
  listStamp?(cid: string): Promise<string | null>;
  save(cid: string, id: string | null, version: number, data: EdicaoConhecimento): Promise<string>;
  reveal(cid: string, id: string, version: number, data: Divulgacao): Promise<void>;
  preview(cid: string, id: string): Promise<Previa>;
  remove(cid: string, id: string, version: number): Promise<void>;
  upload(cid: string, id: string, file: File): Promise<string>;
  image(path: string): Promise<Blob>;
  holders(cid: string, id: string): Promise<{ id: string; title: string }[]>;
  seen(id: number): Promise<void>;
  /** Personalização do catálogo (0018), somente do mestre. */
  definitions?(cid: string): Promise<LinhaDefinicao[]>;
  /** Entrega e identificação de itens (0019), somente do mestre. */
  grantItem?(cid: string, characterId: string, definitionId: string, quantity: number, mask: Mascara | null, operation: string): Promise<void>;
  identifyItem?(cid: string, token: string): Promise<void>;
  /** 0072: "Distribuir itens" pela página Itens: vários itens do catálogo e moedas para vários personagens numa só transação. Falso enquanto não aplicada. */
  distribuicaoDoCatalogo?(): Promise<boolean>;
  /** A distribuição também entrega a NPC sem ficha (0100). */
  entregaANpc?(): Promise<boolean>;
  distribuirDoCatalogo?(cid: string, pedido: PedidoDeDistribuicao, operacao: string): Promise<void>;
  /** 0104: onde um item está agora (comércios, recipientes, NPCs e personagens), só mestre. Falso enquanto não aplicada. */
  procuraDeItens?(): Promise<boolean>;
  procurarItem?(cid: string, itemId: string): Promise<unknown>;
  /** 0103: fabricar gasta ingredientes do inventário do personagem e entrega o produto, tudo ou nada. Falso enquanto não aplicada. */
  fabricacao?(): Promise<boolean>;
  fabricar?(cid: string, personagem: string, ingredientes: { itemId: string; quantidade: number }[], produto: { itemId: string; quantidade: number }, operacao: string): Promise<void>;
  setCombatSheet?(cid: string, id: string, version: number, definitionId: string | null): Promise<void>;
  /** Fichas de NPC, estado vital e PV persistentes (0022). */
  bancoDeNpcs?(): Promise<boolean>;
  /** Adiciona, substitui ou remove (nova nula) a ficha de um NPC; a ficha perdida fica 30 dias em cópia privada. */
  definirFichaNpc?(cid: string, id: string, version: number, nova: NovaFichaDeNpc, pedido: PedidoDeFicha): Promise<{ revision?: number }>;
  vidas?(cid: string): Promise<LinhaVida[]>;
  gravarVida?(cid: string, noteId: string, patch: PatchVida, operacao: string, version?: number): Promise<LinhaVida>;
  saveDefinition?(cid: string, d: LinhaDefinicao, sheet: Secao[], baseName?: string): Promise<number>;
  /** 0053: o servidor leva nome e descrição próprios na entrega e nos tesouros. */
  exemplarPersonalizavel?(): Promise<boolean>;
  propriedadesDoExemplar?(): Promise<boolean>;
  removeDefinition?(cid: string, kind: TipoDefinicao, id: string, version: number, sheet?: Secao[], originalName?: string): Promise<void>;
  /** 0057: fixados de cada usuário. `null` enquanto a migração não existe; o aplicativo segue só com o navegador. */
  fixadosListar?(cid: string): Promise<Partial<Record<string, string[]>> | null>;
  fixadosGravar?(cid: string, secao: string, ids: string[]): Promise<void>;
  /** 0088: locais em destaque no Início, escolhidos pelo mestre. `null` enquanto a migração não existe. */
  locaisDoInicio?(cid: string): Promise<string[] | null>;
  locaisDoInicioGravar?(cid: string, ids: string[]): Promise<void>;
  /** 0092: ids dos NPCs companheiros que quem olha pode ver (o campo `companion` não chega ao jogador). `null` enquanto a migração não existe. */
  companheirosDoGrupo?(cid: string): Promise<string[] | null>;
  /** 0057: grupos de NPCs. `null` enquanto a migração não existe. O jogador só recebe os grupos liberados e os NPCs que já conhece. */
  gruposDeNpcs?(cid: string): Promise<GrupoDeNpcs[] | null>;
  salvarGrupoDeNpcs?(cid: string, id: string | null, nome: string, visibilidade: VisibilidadeDoGrupo): Promise<string>;
  excluirGrupoDeNpcs?(cid: string, id: string): Promise<void>;
  ordenarGruposDeNpcs?(cid: string, ids: string[]): Promise<void>;
  integrantesDoGrupo?(cid: string, id: string, npcs: string[]): Promise<void>;
  /** 0081: liga o vínculo (grupo) a um local ou organização; `null` desliga. */
  ligarGrupoAoRegistro?(cid: string, id: string, registro: string | null): Promise<void>;
}
export type VisibilidadeDoGrupo = "mestre" | "jogadores";
export type GrupoDeNpcs = { id: string; name: string; visibility: VisibilidadeDoGrupo; members: string[]; /** 0081: local ou organização a que o vínculo está ligado (o jogador só recebe se o registro é visível). */ record?: string | null };
