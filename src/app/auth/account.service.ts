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
    return this.http.get<UserAd>(this.adUrl(id));
  }

  updateMyAd(id: string, changes: UpdateAdRequest): Observable<UserAd> {
    return this.http.put<UserAd>(this.adUrl(id), changes);
  }

  private adUrl(id: string): string {
    const endpoint = this.apiConfig.endpoints.adById.replace(/\/$/, "");
    return apiUrl(this.apiConfig, `${endpoint}/${encodeURIComponent(id)}`);
  }
}
