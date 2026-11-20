import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map, Observable } from "rxjs";
import { API_CONFIG, apiUrl } from "./api.config";
import { AuthService } from "./auth.service";

export interface UserProfile {
  id: number;
  login?: string;
  nome?: string;
  cargo?: string;
  inscricao_federal?: string;
  ativo?: boolean;
  email?: string;
  is_admin?: boolean;
  /** Ainda não enviados pela API; o Histórico mostra 0 até existirem. */
  vendas_concluidas?: number;
  vendas_canceladas?: number;
}

export interface UserAd {
  id: string | number;
  title: string;
  description: string;
  price?: number;
  condition?: string;
}

export type UpdateAdRequest = Pick<
  UserAd,
  "title" | "description" | "price" | "condition"
>;

export type UpdateProfileRequest = Pick<UserProfile, "nome" | "cargo" | "email">;

interface ProfileResponse {
  result: Omit<UserProfile, "login">;
}

interface ApiAnnouncement {
  id: string | number;
  titulo: string;
  descricao: string;
  ad_status?: string;
  dt_hr?: string;
}

/** Formato tolerante: a API pode responder em português, em inglês ou dentro de `result`. */
type ApiAdPayload = Partial<UserAd> &
  Partial<ApiAnnouncement> & {
    preco?: number | string;
    condicao?: string;
  };

@Injectable({ providedIn: "root" })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly authService = inject(AuthService);

  getMyProfile(responsibleId: number): Observable<UserProfile> {
    const endpoint = this.apiConfig.endpoints.profileById.replace(/\/$/, "");
    return this.http
      .get<ProfileResponse>(
        apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      )
      .pipe(
        map(({ result }) => ({
          ...result,
          login: this.authService.getLogin() ?? undefined,
        })),
      );
  }

  /**
   * Salva nome, cargo e e-mail do responsável (PUT /profile/:id, no mesmo padrão da leitura).
   * Se a API responder com o perfil atualizado, usamos a resposta; senão, os dados enviados.
   */
  updateMyProfile(responsibleId: number, changes: UpdateProfileRequest): Observable<Partial<UserProfile>> {
    const endpoint = this.apiConfig.endpoints.profileById.replace(/\/$/, "");
    return this.http
      .put<ProfileResponse | Partial<UserProfile> | null>(
        apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
        changes,
      )
      .pipe(
        map((response) => {
          const salvo = response && "result" in response ? response.result : response;
          return { ...changes, ...(salvo ?? {}) };
        }),
      );
  }

  getMyAds(responsibleId: number): Observable<UserAd[]> {
    const endpoint = this.apiConfig.endpoints.adsByResponsibleId.replace(/\/$/, "");
    return this.http
      .get<ApiAnnouncement[]>(
        apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      )
      .pipe(
        map((announcements: ApiAnnouncement[]) =>
          announcements.map((announcement) => ({
            id: announcement.id,
            title: announcement.titulo,
            description: announcement.descricao,
          })),
        ),
      );
  }

  getMyAd(id: string): Observable<UserAd> {
    return this.http
      .get<ApiAdPayload | { result: ApiAdPayload }>(this.adUrl(id))
      .pipe(map((response) => this.toUserAd(response, id)));
  }

  updateMyAd(id: string, changes: UpdateAdRequest): Observable<UserAd> {
    return this.http
      .put<ApiAdPayload | { result: ApiAdPayload } | null>(this.adUrl(id), changes)
      .pipe(map((response) => (response ? this.toUserAd(response, id, changes) : { id, ...changes })));
  }

  private toUserAd(
    response: ApiAdPayload | { result: ApiAdPayload },
    id: string,
    fallback?: UpdateAdRequest,
  ): UserAd {
    const ad: ApiAdPayload =
      "result" in response && response.result && typeof response.result === "object"
        ? response.result
        : (response as ApiAdPayload);
    const rawPrice = ad.price ?? ad.preco ?? fallback?.price;
    const price = rawPrice === undefined || rawPrice === null || rawPrice === "" ? undefined : Number(rawPrice);

    return {
      id: ad.id ?? id,
      title: ad.title ?? ad.titulo ?? fallback?.title ?? "",
      description: ad.description ?? ad.descricao ?? fallback?.description ?? "",
      price: Number.isFinite(price) ? price : undefined,
      condition: ad.condition ?? ad.condicao ?? fallback?.condition ?? "",
    };
  }

  private adUrl(id: string): string {
    const endpoint = this.apiConfig.endpoints.adById.replace(/\/$/, "");
    return apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(id)}`);
  }
}
