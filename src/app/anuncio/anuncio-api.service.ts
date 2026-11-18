import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map, Observable } from "rxjs";
import { API_CONFIG, apiUrl } from "../auth/api.config";
import { AuthService } from "../auth/auth.service";
import {
  AnuncioForm,
  CONDICOES,
  ComponenteForm,
  ItemForm,
  TIPOS_COMPONENTE,
  TIPOS_ITEM,
  normalizarOpcao,
} from "./anuncio.model";

/*
 * CONTRATO COM A API
 * ------------------
 * Todo o formato trocado com o backend está concentrado neste arquivo.
 * Se as rotas ou os nomes dos campos forem diferentes, ajuste apenas aqui.
 *
 *   POST /anuncios          → cria anúncio + lote + itens + componentes (corpo aninhado)
 *   GET  /anuncios/:id      → retorna o anúncio com o lote, itens e componentes aninhados
 *   PUT  /anuncios/:id      → atualiza tudo de uma vez (mesmo corpo do POST).
 *                             Itens/componentes com `id` são atualizados, sem `id` são criados,
 *                             e os que não vierem no corpo devem ser removidos pelo backend.
 *
 * Os campos usam nomes em português (titulo, descricao...), como o restante da API.
 */

type Json = Record<string, unknown>;

@Injectable({ providedIn: "root" })
export class AnuncioApiService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly authService = inject(AuthService);

  criar(anuncio: AnuncioForm): Observable<unknown> {
    const endpoint = this.apiConfig.endpoints.adById.replace(/\/$/, "");
    return this.http.post(apiUrl(this.apiConfig, endpoint), {
      ...this.paraApi(anuncio),
      id_responsavel: this.authService.getResponsibleId(),
    });
  }

  obter(id: string): Observable<AnuncioForm> {
    return this.http
      .get<Json>(this.url(id))
      .pipe(map((resposta) => this.deApi(this.desembrulhar(resposta), id)));
  }

  atualizar(id: string, anuncio: AnuncioForm): Observable<AnuncioForm> {
    return this.http
      .put<Json | null>(this.url(id), this.paraApi(anuncio))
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

  private deApi(r: Json, id: string): AnuncioForm {
    const lote = (this.obj(r["lote"]) ?? this.primeiro(r["lotes"]) ?? {}) as Json;
    const itens = this.lista(lote["itens"] ?? r["itens"]);

    return {
      id: (r["id"] as string | number | undefined) ?? id,
      titulo: this.txt(r["titulo"] ?? r["title"]),
      descricao: this.txt(r["descricao"] ?? r["description"]),
      condicao: normalizarOpcao(CONDICOES, r["condicao"] ?? r["condition"]),
      preco: this.num(r["preco"] ?? r["price"]),
      fotos: this.lista(r["fotos"] ?? r["photos"]).filter((f): f is string => typeof f === "string"),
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

  private url(id: string): string {
    const endpoint = this.apiConfig.endpoints.adById.replace(/\/$/, "");
    return apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(id)}`);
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
