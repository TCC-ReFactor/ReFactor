import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { EMPTY, Observable, defaultIfEmpty, expand, filter, map, take, throwError } from "rxjs";
import { API_CONFIG, apiUrl } from "../auth/api.config";
import { AuthService } from "../auth/auth.service";
import {
  AnuncioFeedItem,
  AnuncioFeedPage,
  AnuncioForm,
  CONDICOES,
  ComponenteForm,
  ItemForm,
  TIPOS_COMPONENTE,
  TIPOS_ITEM,
  TAMANHO_PAGINA_FEED,
  normalizarOpcao,
} from "./anuncio.model";

/*
 * CONTRATO COM A API
 * ------------------
 * Todo o formato trocado com o backend está concentrado neste arquivo.
 * Se as rotas ou os nomes dos campos forem diferentes, ajuste apenas aqui.
 *
 *   POST /createAnnouncement/:id → cria anúncio + lote + itens + componentes; id é o responsável
 *   GET  /announcementEditView/:ad/:id → retorna o anúncio pelo ID do anúncio e do responsável
 *   PUT  /editAnnouncement/:ad/:id → atualiza anúncio e acrescenta arquivos enviados em `imagens`.
 *
 * Os campos usam nomes em português (titulo, descricao...), como o restante da API.
 */

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAnuncioFeedItem(value: unknown): value is AnuncioFeedItem {
  return (
    isRecord(value) &&
    "id" in value &&
    (typeof value["id"] === "string" || typeof value["id"] === "number")
  );
}

function isAnuncioFeedItemArray(value: unknown): value is AnuncioFeedItem[] {
  return Array.isArray(value) && value.every(isAnuncioFeedItem);
}

function anunciosDoCarrossel(resposta: unknown): AnuncioFeedItem[] {
  const raiz = isRecord(resposta) ? resposta : null;
  const dados = raiz && isRecord(raiz["data"]) ? raiz["data"] : null;
  const recipientes = [raiz, dados];

  const lista = Array.isArray(resposta)
    ? resposta
    : recipientes
        .flatMap((recipiente) =>
          recipiente ? ["announcements", "result", "anuncios", "data"].map((chave) => recipiente[chave]) : [],
        )
        .find(Array.isArray);

  if (!isAnuncioFeedItemArray(lista)) {
    throw new Error("A API do carrossel não retornou uma lista válida de anúncios.");
  }

  return lista;
}

@Injectable({ providedIn: "root" })
export class AnuncioApiService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly authService = inject(AuthService);

  criar(anuncio: AnuncioForm): Observable<unknown> {
    const responsibleId = this.authService.getResponsibleId();
    if (responsibleId === null) {
      return throwError(() => new Error("Não foi possível identificar o responsável."));
    }

    const endpoint = this.apiConfig.endpoints.createAnnouncement.replace(/\/$/, "");
    return this.http.post(
      apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      this.paraFormData(anuncio, {
        ...this.paraApi(anuncio),
        id_responsavel: responsibleId,
      }),
    );
  }

  obter(adId: string): Observable<AnuncioForm> {
    const responsibleId = this.authService.getResponsibleId();
    if (responsibleId === null) {
      return throwError(() => new Error("Não foi possível identificar o responsável."));
    }

    return this.http
      .get<unknown>(this.viewUrl(adId, responsibleId))
      .pipe(
        map((resposta) => {
          const anuncio = this.desembrulharObjeto(resposta);
          if (!anuncio) throw new Error("A API não retornou o anúncio.");
          const carregado = this.deApi(anuncio, adId);
          if (String(carregado.id) !== adId) {
            throw new Error(`A API retornou o anúncio ${carregado.id}, mas foi solicitado ${adId}.`);
          }
          return carregado;
        }),
      );
  }

  obterPaginaFeed(page: number): Observable<AnuncioFeedPage> {
    const endpoint = this.apiConfig.endpoints.adsFeedByPage.replace(/\/$/, "");
    return this.http.get<AnuncioFeedPage>(
      apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(page)}`),
    );
  }

  obterAnunciosCarrossel(): Observable<AnuncioFeedItem[]> {
    const endpoint = this.apiConfig.endpoints.announcementsCarousel.replace(/\/$/, "");
    return this.http
      .get<unknown>(apiUrl(this.apiConfig, endpoint))
      .pipe(map((resposta) => anunciosDoCarrossel(resposta)));
  }

  buscarNoFeed(id: string): Observable<AnuncioFeedItem | null> {
    return this.obterPaginaFeed(1).pipe(
      expand((page, index) =>
        page.result.some((anuncio) => String(anuncio.id) === id) ||
        page.result.length < TAMANHO_PAGINA_FEED
          ? EMPTY
          : this.obterPaginaFeed(index + 2),
      ),
      map((page) => page.result.find((anuncio) => String(anuncio.id) === id)),
      filter((anuncio): anuncio is AnuncioFeedItem => anuncio !== undefined),
      take(1),
      defaultIfEmpty(null),
    );
  }

  atualizar(id: string, anuncio: AnuncioForm): Observable<AnuncioForm> {
    const responsibleId = this.authService.getResponsibleId();
    if (responsibleId === null) {
      return throwError(() => new Error("Não foi possível identificar o responsável."));
    }

    return this.http
      .put<Json | null>(
        this.editUrl(id, responsibleId),
        this.paraFormData(anuncio, this.paraApi(anuncio)),
      )
      .pipe(
        map((resposta) => {
          const corpo = resposta ? this.desembrulhar(resposta) : null;
          // Se a API devolver o anúncio completo, usamos ele; senão mantemos o que foi enviado.
          return corpo && (corpo["titulo"] !== undefined || corpo["title"] !== undefined)
            ? this.deApi(corpo, id)
            : anuncio;
        }),
      );
  }

  // ---------- conversões ----------

  private paraApi(a: AnuncioForm): Json {
    return {
      titulo: a.titulo.trim(),
      descricao: a.descricao.trim(),
      condicao: a.condicao,
      preco: a.preco,
      fotos: a.fotos,
      lote: {
        ...(a.lote.id !== undefined ? { id: a.lote.id } : {}),
        titulo: a.lote.titulo.trim(),
        condicao: a.lote.condicao,
        observacoes: a.lote.observacoes.trim(),
        itens: a.lote.itens.map((item) => ({
          ...(item.id !== undefined ? { id: item.id } : {}),
          tipo: item.tipo,
          marca: item.marca.trim(),
          modelo: item.modelo.trim(),
          numero_serie: item.numeroSerie.trim(),
          quantidade: item.quantidade,
          observacoes: item.observacoes.trim(),
          componentes: item.componentes.map((c) => ({
            ...(c.id !== undefined ? { id: c.id } : {}),
            tipo: c.tipo,
            marca: c.marca.trim(),
            modelo: c.modelo.trim(),
            condicao: c.condicao,
            quantidade: c.quantidade,
            observacoes: c.observacoes.trim(),
          })),
        })),
      },
    };
  }

  private paraFormData(anuncio: AnuncioForm, dados: Json): FormData {
    const formData = new FormData();
    for (const [chave, valor] of Object.entries(dados)) {
      if (chave === "fotos" || valor === undefined || valor === null) continue;
      formData.append(chave, typeof valor === "string" ? valor : JSON.stringify(valor));
    }
    for (const arquivo of anuncio.arquivosFotos) {
      if (arquivo) formData.append("imagens", arquivo, arquivo.name);
    }
    return formData;
  }

  private deApi(r: Json, id: string): AnuncioForm {
    const lote = (this.obj(r["lote"]) ?? this.primeiro(r["lotes"] ?? r["lots"]) ?? {}) as Json;
    const itens = this.lista(lote["itens"] ?? r["itens"]);
    const fotos = this.fotosDeApi(r);

    return {
      id:
        (r["id"] as string | number | undefined) ??
        (r["id_anuncio"] as string | number | undefined) ??
        (r["anuncio_id"] as string | number | undefined) ??
        (r["idAnuncio"] as string | number | undefined) ??
        (r["announcement_id"] as string | number | undefined) ??
        (r["announcementId"] as string | number | undefined) ??
        (r["ad_id"] as string | number | undefined) ??
        (r["id_ad"] as string | number | undefined) ??
        id,
      titulo: this.txt(r["titulo"] ?? r["title"]),
      descricao: this.txt(r["descricao"] ?? r["description"]),
      condicao: normalizarOpcao(CONDICOES, r["condicao"] ?? r["condition"]),
      preco: this.num(r["preco"] ?? r["price"]),
      fotos,
      arquivosFotos: fotos.map(() => null),
      lote: {
        id: lote["id"] as string | number | undefined,
        titulo: this.txt(lote["titulo"] ?? lote["title"]),
        condicao: normalizarOpcao(CONDICOES, lote["condicao"] ?? lote["condition"]),
        observacoes: this.txt(lote["observacoes"] ?? lote["notes"]),
        itens: itens.map((i) => this.itemDeApi(i as Json)),
      },
    };
  }

  private itemDeApi(i: Json): ItemForm {
    return {
      id: i["id"] as string | number | undefined,
      tipo: normalizarOpcao(TIPOS_ITEM, i["tipo"] ?? i["type"]),
      marca: this.txt(i["marca"] ?? i["brand"]),
      modelo: this.txt(i["modelo"] ?? i["model"]),
      numeroSerie: this.txt(i["numero_serie"] ?? i["numeroSerie"] ?? i["serial"]),
      quantidade: this.num(i["quantidade"] ?? i["quantity"]) ?? 1,
      observacoes: this.txt(i["observacoes"] ?? i["notes"]),
      componentes: this.lista(i["componentes"] ?? i["components"]).map((c) =>
        this.componenteDeApi(c as Json),
      ),
    };
  }

  private componenteDeApi(c: Json): ComponenteForm {
    return {
      id: c["id"] as string | number | undefined,
      tipo: normalizarOpcao(TIPOS_COMPONENTE, c["tipo"] ?? c["type"]),
      marca: this.txt(c["marca"] ?? c["brand"]),
      modelo: this.txt(c["modelo"] ?? c["model"]),
      condicao: normalizarOpcao(CONDICOES, c["condicao"] ?? c["condition"]),
      quantidade: this.num(c["quantidade"] ?? c["quantity"]) ?? 1,
      observacoes: this.txt(c["observacoes"] ?? c["notes"]),
    };
  }

  private desembrulhar(r: Json): Json {
    return this.obj(r["result"]) ?? r;
  }

  private desembrulharObjeto(r: unknown): Json | null {
    const direto = this.obj(r);
    if (direto) {
      for (const chave of ["result", "anuncio", "announcement", "data"]) {
        const valor = direto[chave];
        const envolvido = this.obj(valor);
        if (envolvido) {
          return { ...direto, ...envolvido };
        }
        if (Array.isArray(valor) && valor.length) {
          const primeiro = this.obj(valor[0]);
          if (primeiro) return { ...direto, ...primeiro };
        }
      }
      return direto;
    }

    if (Array.isArray(r) && r.length) return this.obj(r[0]);
    return null;
  }

  private anuncioDoFeed(item: AnuncioFeedItem, id: string): AnuncioForm {
    const preco = item.preco ?? item.price;
    const fotos = this.fotosDeApi(item as unknown as Json);
    return {
      id: item.id ?? id,
      titulo: this.txt(item.titulo),
      descricao: this.txt(item.descricao),
      condicao: normalizarOpcao(CONDICOES, item.condicao ?? item.condition ?? item.estado),
      preco: this.num(preco),
      fotos,
      arquivosFotos: fotos.map(() => null),
      lote: { titulo: "", condicao: "", observacoes: "", itens: [] },
    };
  }

  private fotosDeApi(r: Json): string[] {
    const fotos = this.lista(r["fotos"] ?? r["photos"] ?? r["imagens"] ?? r["images"]);
    return fotos
      .map((foto) => {
        if (typeof foto === "string") return foto;
        const objeto = this.obj(foto);
        return objeto ? this.txt(objeto["url"] ?? objeto["src"] ?? objeto["path"]) : "";
      })
      .filter(Boolean);
  }

  private viewUrl(adId: string, responsibleId: number): string {
    const endpoint = this.apiConfig.endpoints.announcementEditViewById.replace(/\/$/, "");
    return apiUrl(
      this.apiConfig,
      `${endpoint}/${encodeURIComponent(adId)}/${encodeURIComponent(responsibleId)}`,
    );
  }

  private editUrl(adId: string, responsibleId: number): string {
    const endpoint = this.apiConfig.endpoints.editAnnouncement.replace(/\/$/, "");
    return apiUrl(
      this.apiConfig,
      `${endpoint}/${encodeURIComponent(adId)}/${encodeURIComponent(responsibleId)}`,
    );
  }

  private obj(v: unknown): Json | null {
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null;
  }

  private primeiro(v: unknown): Json | null {
    return Array.isArray(v) && v.length ? this.obj(v[0]) : null;
  }

  private lista(v: unknown): unknown[] {
    return Array.isArray(v) ? v : [];
  }

  private txt(v: unknown): string {
    return v === undefined || v === null ? "" : String(v);
  }

  private num(v: unknown): number | null {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
}
