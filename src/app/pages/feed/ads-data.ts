import type { AnuncioFeedItem } from "../../anuncio/anuncio.model";

export type AdCategory = "notebook" | "desktop" | "monitores" | "componentes" | "perifericos";
export type AdCondition = "novo" | "seminovo" | "usado" | "avarias";
export type AdSortOrder = "relevantes" | "recentes" | "antigos";
export type PriceSortOrder = "padrao" | "crescente" | "decrescente";

export interface Ad {
  id: string;
  sellerId?: string;
  title: string;
  op: string;
  description: string;
  fullDescription: string;
  price?: number;
  time: string;
  publishedHoursAgo?: number;
  estado?: string;
  status?: string;
  categoria?: AdCategory;
  condicao?: AdCondition;
  photo?: string;
}

export const CONDITION_LABELS: Record<AdCondition, string> = {
  novo: "Novo",
  seminovo: "Seminovo",
  usado: "Usado",
  avarias: "Com avarias",
};

export function anuncioParaFeed(anuncio: AnuncioFeedItem): Ad {
  const categoria = normalizarCategoria(
    anuncio.categoria ?? anuncio.category ?? anuncio.tipo ?? anuncio.type,
  );
  const condicao = normalizarCondicao(anuncio.condicao ?? anuncio.condition);
  const data = anuncio.dt_hr ? new Date(anuncio.dt_hr) : null;
  const horasDesdePublicacao =
    data && Number.isFinite(data.getTime())
      ? Math.max(0, Math.floor((Date.now() - data.getTime()) / 3_600_000))
      : null;
  const responsavel =
    typeof anuncio.id_responsavel === "object" && anuncio.id_responsavel
      ? anuncio.id_responsavel.nome
      : undefined;
  const responsavelId =
    typeof anuncio.id_responsavel === "object" && anuncio.id_responsavel
      ? anuncio.id_responsavel.id ??
        anuncio.id_responsavel.id_responsavel ??
        anuncio.id_responsavel.responsible_id ??
        anuncio.id_responsavel.responsavel_id
      : anuncio.id_responsavel;
  const sellerId = responsavelId ?? anuncio.responsible_id ?? anuncio.responsavel_id;
  const imagem = [
    ...(anuncio.fotos ?? []),
    ...(anuncio.photos ?? []),
    ...(anuncio.imagens ?? []).map((foto) =>
      typeof foto === "string" ? foto : foto.url ?? "",
    ),
  ].find((foto) => foto.trim());
  const valorPreco = anuncio.preco ?? anuncio.price;
  const preco =
    valorPreco === undefined || valorPreco === null || valorPreco === ""
      ? undefined
      : Number(valorPreco);

  return {
    id: String(anuncio.id),
    sellerId: sellerId === undefined || sellerId === null ? undefined : String(sellerId),
    title: anuncio.titulo?.trim() || "Anúncio sem título",
    op: responsavel?.trim() || "Responsável",
    description: anuncio.descricao?.trim() || "Sem descrição informada.",
    fullDescription: anuncio.descricao?.trim() || "Sem descrição informada.",
    price: preco !== undefined && Number.isFinite(preco) ? preco : undefined,
    time: horasDesdePublicacao === null ? "Data não informada" : formatarTempo(horasDesdePublicacao),
    publishedHoursAgo: horasDesdePublicacao ?? undefined,
    estado: anuncio.estado ?? undefined,
    status: anuncio.ad_status?.trim() || undefined,
    categoria,
    condicao,
    photo: imagem,
  };
}

function normalizarCategoria(valor: string | null | undefined): AdCategory | undefined {
  const categoria = valor?.trim().toLowerCase();
  if (!categoria) return undefined;
  if (categoria === "monitor") return "monitores";
  if (categoria === "periferico") return "perifericos";
  const categorias: AdCategory[] = ["notebook", "desktop", "monitores", "componentes", "perifericos"];
  return categorias.find((item) => item === categoria);
}

function normalizarCondicao(valor: string | null | undefined): AdCondition | undefined {
  const condicao = valor?.trim().toLowerCase();
  if (!condicao) return undefined;
  if (condicao.includes("novo") && condicao.includes("semi")) return "seminovo";
  if (condicao === "novo") return "novo";
  if (condicao === "usado") return "usado";
  if (condicao.includes("avaria") || condicao === "defeituoso") return "avarias";
  return undefined;
}

function formatarTempo(horas: number): string {
  if (horas < 1) return "Há menos de 1h";
  if (horas < 24) return `Há ${horas}h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "Há 1 dia" : `Há ${dias} dias`;
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
