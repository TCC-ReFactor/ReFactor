/**
 * Estrutura completa de um anúncio:
 * Anúncio → Lote → Itens (1 ou mais) → Componentes (1 ou mais por item)
 */

export interface ComponenteForm {
  id?: string | number;
  tipo: string;
  marca: string;
  modelo: string;
  condicao: string;
  quantidade: number | null;
  observacoes: string;
}

export interface ItemForm {
  id?: string | number;
  tipo: string;
  marca: string;
  modelo: string;
  numeroSerie: string;
  quantidade: number | null;
  observacoes: string;
  componentes: ComponenteForm[];
}

export interface LoteForm {
  id?: string | number;
  titulo: string;
  condicao: string;
  observacoes: string;
  itens: ItemForm[];
}

export interface AnuncioForm {
  id?: string | number;
  titulo: string;
  condicao: string;
  descricao: string;
  preco: number | null;
  fotos: string[];
  arquivosFotos: Array<File | null>;
  lote: LoteForm;
}

export interface AnuncioFeedItem {
  id: string | number;
  titulo?: string | null;
  descricao?: string | null;
  ad_status?: string | null;
  dt_hr?: string | null;
  preco?: number | string | null;
  price?: number | string | null;
  condicao?: string | null;
  condition?: string | null;
  estado?: string | null;
  categoria?: string | null;
  category?: string | null;
  tipo?: string | null;
  type?: string | null;
  fotos?: string[] | null;
  photos?: string[] | null;
  imagens?: Array<string | { url?: string | null }> | null;
  id_responsavel?:
    | string
    | number
    | {
        id?: string | number | null;
        id_responsavel?: string | number | null;
        responsible_id?: string | number | null;
        responsavel_id?: string | number | null;
        nome?: string | null;
      }
    | null;
  responsible_id?: string | number | null;
  responsavel_id?: string | number | null;
}

export interface AnuncioFeedPage {
  page: string;
  result: AnuncioFeedItem[];
}

export const TAMANHO_PAGINA_FEED = 15;

export interface Opcao {
  value: string;
  label: string;
}

export const CONDICOES: Opcao[] = [
  { value: "novo", label: "Novo" },
  { value: "seminovo", label: "Seminovo" },
  { value: "usado", label: "Usado" },
  { value: "avarias", label: "Com avarias" },
];

export const TIPOS_ITEM: Opcao[] = [
  { value: "notebook", label: "Notebook" },
  { value: "desktop", label: "Desktop" },
  { value: "monitor", label: "Monitor" },
  { value: "servidor", label: "Servidor" },
  { value: "periferico", label: "Periférico" },
  { value: "outro", label: "Outro" },
];

export const TIPOS_COMPONENTE: Opcao[] = [
  { value: "processador", label: "Processador" },
  { value: "memoria", label: "Memória RAM" },
  { value: "armazenamento", label: "Armazenamento (SSD/HD)" },
  { value: "placa-video", label: "Placa de vídeo" },
  { value: "placa-mae", label: "Placa-mãe" },
  { value: "fonte", label: "Fonte" },
  { value: "bateria", label: "Bateria" },
  { value: "tela", label: "Tela" },
  { value: "outro", label: "Outro" },
];

export function rotulo(opcoes: Opcao[], valor: string | null | undefined): string {
  if (!valor) return "";
  const v = valor.toLowerCase();
  return opcoes.find((o) => o.value === v || o.label.toLowerCase() === v)?.label ?? valor;
}

/** Converte um valor livre vindo da API para o `value` da lista, se existir. */
export function normalizarOpcao(opcoes: Opcao[], valor: unknown): string {
  if (typeof valor !== "string") return "";
  const v = valor.trim().toLowerCase();
  return opcoes.find((o) => o.value === v || o.label.toLowerCase() === v)?.value ?? valor.trim();
}

export function novoComponente(): ComponenteForm {
  return { tipo: "", marca: "", modelo: "", condicao: "", quantidade: 1, observacoes: "" };
}

export function novoItem(): ItemForm {
  return {
    tipo: "",
    marca: "",
    modelo: "",
    numeroSerie: "",
    quantidade: 1,
    observacoes: "",
    componentes: [],
  };
}

export function novoAnuncio(): AnuncioForm {
  return {
    titulo: "",
    condicao: "",
    descricao: "",
    preco: null,
    fotos: [],
    arquivosFotos: [],
    lote: { titulo: "", condicao: "", observacoes: "", itens: [] },
  };
}

export function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

export function itemValido(item: ItemForm): boolean {
  return Boolean(item.tipo && item.marca.trim() && item.modelo.trim() && (item.quantidade ?? 0) >= 1);
}

export function componenteValido(c: ComponenteForm): boolean {
  return Boolean(c.tipo && c.marca.trim() && c.modelo.trim() && c.condicao && (c.quantidade ?? 0) >= 1);
}

export function descreverItem(item: ItemForm): string {
  const partes = [rotulo(TIPOS_ITEM, item.tipo), item.marca, item.modelo].filter(Boolean);
  return partes.join(" · ") || "Item sem nome";
}

export function descreverComponente(c: ComponenteForm): string {
  const partes = [rotulo(TIPOS_COMPONENTE, c.tipo), c.marca, c.modelo].filter(Boolean);
  return partes.join(" · ") || "Componente sem nome";
}

/** Algo que impede salvar, com o item/componente onde está (para levar a pessoa até lá). */
export interface ProblemaLote {
  texto: string;
  parte: "lote" | "itens";
  item?: ItemForm;
  componente?: ComponenteForm;
}

export function loteValido(lote: LoteForm): boolean {
  return lote.titulo.trim().length >= 3 && Boolean(lote.condicao);
}

/** Regras do lote: dados do lote, pelo menos 1 item, e cada item com pelo menos 1 componente. */
export function problemasDoLote(lote: LoteForm): ProblemaLote[] {
  const p: ProblemaLote[] = [];
  if (lote.titulo.trim().length < 3) p.push({ texto: "Título do lote", parte: "lote" });
  if (!lote.condicao) p.push({ texto: "Condição do lote", parte: "lote" });
  if (!lote.itens.length) p.push({ texto: "O lote precisa de pelo menos um item", parte: "itens" });

  lote.itens.forEach((item, i) => {
    const nome = `Item ${i + 1}`;
    if (!itemValido(item)) p.push({ texto: `${nome}: campos obrigatórios`, parte: "itens", item });
    if (!item.componentes.length) {
      p.push({ texto: `${nome}: precisa de pelo menos um componente`, parte: "itens", item });
    }
    item.componentes.forEach((c, j) => {
      if (!componenteValido(c)) {
        p.push({ texto: `${nome}, componente ${j + 1}: campos obrigatórios`, parte: "itens", item, componente: c });
      }
    });
  });
  return p;
}

/** Situação de cada etapa (Lote, Itens, Componentes) para o stepper. */
export function etapasDoLote(lote: LoteForm): [boolean, boolean, boolean] {
  const itensOk = lote.itens.length > 0 && lote.itens.every(itemValido);
  const componentesOk =
    lote.itens.length > 0 &&
    lote.itens.every((i) => i.componentes.length > 0 && i.componentes.every(componenteValido));
  return [loteValido(lote), itensOk, componentesOk];
}
