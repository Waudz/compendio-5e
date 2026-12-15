/** Ícone de quem não tem imagem: um por categoria ou subcategoria, num lugar só. A ordem de apresentação é imagem autorizada, este ícone e,
 *  por fim, o genérico da entidade. Interrogação é outra coisa: significa aparência ainda desconhecida. */
import { Axe, Backpack, BookOpen, BowArrow, CircleDot, Coins, Feather, Flame, FlaskConical, Gem, Ghost, Hammer, Heart, Key, Music, Package, PawPrint, RefreshCw, Scroll, Shield, Shirt, Skull, Sparkles, Sword, Swords, Telescope, UsersRound, Utensils, Wand2, Wrench, type LucideIcon } from "lucide-react";

import { CriaturaAberracao, CriaturaBesta, CriaturaCelestial, CriaturaConstructo, CriaturaCorruptor, CriaturaDragao, CriaturaElemental, CriaturaFada, CriaturaGigante, CriaturaHumanoide, CriaturaLimo, CriaturaMonstruosidade, CriaturaMortoVivo, CriaturaPlanta } from "./iconesDeCriatura";

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const primeiro = (texto: string, regras: [RegExp, LucideIcon][]) => regras.find(([r]) => r.test(texto))?.[1];

const ITENS: [RegExp, LucideIcon][] = [
  [/\b(pocao|pocoes|frasco|acido|agua benta|oleo|veneno|antitoxina|fogo alquimico|elixir|filtro)\b/, FlaskConical],
  [/\b(pergaminho)\b/, Scroll], [/\b(livro|tomo|manual|grimorio)\b/, BookOpen], [/\b(anel)\b/, CircleDot],
  [/\b(amuleto|colar|medalhao|periapto|talisma|gema|diamante|rubi|joia|pedra preciosa)\b/, Gem], [/\b(moeda|moedas)\b/, Coins],
  [/\b(escudo)\b/, Shield], [/\b(armadura|cota|couraca|brunea|loriga|gibao|acolchoada|peitoral|manto|capa|botas|luvas|manoplas)\b/, Shirt],
  [/\b(arco|besta|flecha|flechas|virote|virotes|funda|municao|zarabatana|dardo)\b/, BowArrow], [/\b(machado|machadinha)\b/, Axe],
  [/\b(martelo|malho|maca|clava|porrete|mangual)\b/, Hammer], [/\b(varinha|cajado|bastao|orbe|cetro)\b/, Wand2],
  [/\b(espada|adaga|cimitarra|rapieira|lanca|alabarda|glaive|picareta|tridente|chicote|foice|arma)\b/, Sword],
  [/\b(alaude|flauta|tambor|lira|trompa|viola|instrumento musical)\b/, Music], [/\b(ferramenta|ferramentas|kit|suprimentos|utensilios)\b/, Wrench],
];
const MAGIAS: [RegExp, LucideIcon][] = [[/abjuracao/, Shield], [/adivinhacao/, Telescope], [/conjuracao/, Wand2], [/encantamento/, Heart], [/evocacao/, Flame], [/ilusao/, Ghost], [/necromancia/, Skull], [/transmutacao/, RefreshCw]];
const CRIATURAS: [RegExp, LucideIcon][] = [[/^aberracao/, CriaturaAberracao], [/^celestial/, CriaturaCelestial], [/^constructo/, CriaturaConstructo], [/^corruptor|^infero/, CriaturaCorruptor], [/^dragao/, CriaturaDragao], [/^elemental/, CriaturaElemental], [/^fada|^feerico/, CriaturaFada], [/^fera|^besta|^enxame/, CriaturaBesta], [/^gigante/, CriaturaGigante], [/^gosma|^limo/, CriaturaLimo], [/^humanoide/, CriaturaHumanoide], [/^monstruosidade/, CriaturaMonstruosidade], [/^morto/, CriaturaMortoVivo], [/^planta/, CriaturaPlanta]];

/** Um ícone por categoria de item (valor do catálogo ou do item próprio). */
const POR_CATEGORIA: Readonly<Record<string, LucideIcon>> = {
  arma: Sword, armadura: Shirt, escudo: Shield, municao: BowArrow, pocao: FlaskConical, pergaminho: Scroll, ferramenta: Wrench, kit: Wrench,
  tesouro: Gem, "material-criatura": PawPrint, alimento: Utensils, foco: Wand2, magico: Sparkles, equipamento: Backpack, pacote: Backpack, mercadoria: Package, outro: Backpack, missao: Key,
};
export const iconeDaCategoria = (categoria: string): LucideIcon => POR_CATEGORIA[categoria] ?? Backpack;

/** `texto` é o nome seguido do tipo que a lista já mostra (por exemplo, "Adaga Arma"). O nome vem primeiro porque é mais específico. */
/** "Objetos de valor" e "Itens de missão" são decididos só pela categoria; nas demais o nome ainda distingue (livro, anel...). */
export const iconeDeItem = (nome: string, tipo = ""): LucideIcon => /^missao$|itens de missao/.test(semAcento(tipo)) ? Key : /^tesouro$|objetos de valor/.test(semAcento(tipo)) ? Gem : primeiro(semAcento(nome), ITENS) ?? primeiro(semAcento(tipo), ITENS) ?? Backpack;
export const iconeDeMagia = (resumo = ""): LucideIcon => primeiro(semAcento(resumo), MAGIAS) ?? Sparkles;
export const iconeDeCriatura = (resumo = ""): LucideIcon => primeiro(semAcento(resumo), CRIATURAS) ?? Skull;

const REGRAS: Readonly<Partial<Record<string, LucideIcon>>> = {
  origens: Feather, racas: UsersRound, classes: Swords, subclasses: Shield, talentos: Sparkles, regras: BookOpen,
};
export const iconeDeRegra = (categoria: string) => REGRAS[categoria];
