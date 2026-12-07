import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map, Observable } from "rxjs";
import { API_CONFIG, apiUrl } from "./api.config";
import { AuthService } from "./auth.service";

export interface UserProfile {
  id: number | string;
  organizationImage?: string | null;
  id_organizacao?: { imagem?: string | null } | number | null;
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

export type UpdateProfileRequest = Pick<
  UserProfile,
  "nome" | "cargo" | "email" | "login" | "inscricao_federal"
> & { senha_atual?: string; senha?: string };

interface ProfileResponse {
  result: UserProfile;
  responsible?: UserProfile;
  organization?: { imagem?: string | null } | null;
}

interface ApiAnnouncement {
  id?: string | number;
  id_anuncio?: string | number;
  anuncio_id?: string | number;
  idAnuncio?: string | number;
  announcement_id?: string | number;
  announcementId?: string | number;
  ad_id?: string | number;
  id_ad?: string | number;
  anuncio?: ApiAnnouncement;
  announcement?: ApiAnnouncement;
  titulo?: string;
  descricao?: string;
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

  getMyProfile(responsibleId: number | string): Observable<UserProfile> {
    const endpoint = this.apiConfig.endpoints.profileById.replace(/\/$/, "");
    return this.http
      .get<ProfileResponse>(
        apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      )
      .pipe(
        map((response) => {
          const result = response.result ?? response.responsible;
          if (!result) throw new Error("A API não retornou os dados do responsável.");

          const organization = result.id_organizacao;
          const organizationImage =
            response.organization?.imagem ??
            (typeof organization === "object" ? organization?.imagem : undefined) ??
            result.organizationImage;

          return {
            ...result,
            organizationImage,
            login:
              result.login ??
              (String(responsibleId) === String(this.authService.getResponsibleId())
                ? this.authService.getLogin() ?? undefined
                : undefined),
          };
        }),
      );
  }

  updateOrganizationImage(
    responsibleId: number | string,
    image: File,
  ): Observable<{ imagem: string }> {
    const endpoint = this.apiConfig.endpoints.organizationImage.replace(/\/$/, "");
    const formData = new FormData();
    formData.append("imagem", image, image.name);
    return this.http.put<{ imagem: string }>(
      apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      formData,
    );
  }

  /** Salva os dados do responsável; a senha só é devolvida no request, nunca no perfil local. */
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
          return {
            nome: salvo?.nome ?? changes.nome,
            cargo: salvo?.cargo ?? changes.cargo,
            email: salvo?.email ?? changes.email,
            login: salvo?.login ?? changes.login,
            inscricao_federal:
              salvo?.inscricao_federal ?? changes.inscricao_federal,
          };
        }),
      );
  }

  getMyAds(responsibleId: number | string): Observable<UserAd[]> {
    const endpoint = this.apiConfig.endpoints.adsByResponsibleId.replace(/\/$/, "");
    return this.http
      .get<ApiAnnouncement[] | { result: ApiAnnouncement[] }>(
        apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(responsibleId)}`),
      )
      .pipe(
        map((response) => {
          const announcements = Array.isArray(response) ? response : response.result ?? [];
          return announcements.map((announcement) => {
            const anuncio = announcement.anuncio ?? announcement.announcement ?? announcement;
            const id =
              anuncio.id ??
              anuncio.id_anuncio ??
              anuncio.anuncio_id ??
              anuncio.idAnuncio ??
              anuncio.announcement_id ??
              anuncio.announcementId ??
              anuncio.ad_id ??
              anuncio.id_ad ??
              announcement.id ??
              announcement.id_anuncio ??
              announcement.anuncio_id ??
              announcement.idAnuncio ??
              announcement.announcement_id ??
              announcement.announcementId ??
              announcement.ad_id ??
              announcement.id_ad;

            return {
              id: id as string | number,
              title: anuncio.titulo ?? (anuncio as ApiAdPayload).title ?? "",
              description: anuncio.descricao ?? (anuncio as ApiAdPayload).description ?? "",
              price: this.optionalPrice((anuncio as ApiAdPayload).preco ?? (anuncio as ApiAdPayload).price),
            };
          }).filter((announcement) => announcement.id !== undefined);
        }),
      );
  }

  private optionalPrice(value: unknown): number | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const price = Number(value);
    return Number.isFinite(price) ? price : undefined;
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

  deleteMyAd(id: string | number, responsibleId: string | number): Observable<unknown> {
    const endpoint = this.apiConfig.endpoints.deleteAnnouncement.replace(/\/$/, "");
    return this.http.delete(
      apiUrl(
        this.apiConfig,
        `${endpoint}/${encodeURIComponent(id)}/${encodeURIComponent(responsibleId)}`,
      ),
    );
  }

  private toUserAd(
    response: ApiAdPayload | { result: ApiAdPayload },
    id: string,
    fallback?: UpdateAdRequest,
  ): UserAd {
    let ad: ApiAdPayload = response as ApiAdPayload;
    const responseObject = response as unknown as Record<string, unknown>;
    for (const key of ["result", "anuncio", "announcement", "data"]) {
      const wrapped = responseObject[key];
      if (wrapped && typeof wrapped === "object" && !Array.isArray(wrapped)) {
        ad = wrapped as ApiAdPayload;
        break;
      }
      if (Array.isArray(wrapped) && wrapped.length && typeof wrapped[0] === "object") {
        ad = wrapped[0] as ApiAdPayload;
        break;
      }
    }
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
