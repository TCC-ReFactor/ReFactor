import { isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { inject, Injectable, PLATFORM_ID } from "@angular/core";
import { Observable, tap } from "rxjs";
import { API_CONFIG, apiUrl } from "./api.config";

interface LoginResponse {
  message: string;
  auth_token: string;
  responsible_id?: number;
}

function responsibleIdFromToken(token: string): number | null {
  const [, encodedPayload] = token.split(".");
  if (!encodedPayload) {
    return null;
  }

  try {
    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const binaryPayload = globalThis.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const payloadBytes = Uint8Array.from(binaryPayload, (character) => character.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (typeof payload !== "object" || payload === null || !("responsible_id" in payload)) {
      return null;
    }

    const id = payload.responsible_id;
    return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly tokenKey = "auth_token";
  private readonly responsibleIdKey = "responsible_id";
  private readonly loginKey = "auth_login";

  login(login: string, senha: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(
        apiUrl(this.apiConfig, this.apiConfig.endpoints.login),
        { login, senha },
      )
      .pipe(
        tap((response: LoginResponse) => {
          if (typeof response.auth_token !== "string" || !response.auth_token.trim()) {
            this.clearStoredCredentials();
            throw new Error("A API não retornou um token de autenticação válido.");
          }

          const responsibleId =
            typeof response.responsible_id === "number" &&
            Number.isSafeInteger(response.responsible_id) &&
            response.responsible_id > 0
              ? response.responsible_id
              : responsibleIdFromToken(response.auth_token);

          if (responsibleId === null) {
            this.clearStoredCredentials();
            throw new Error(
              "A API autenticou, mas não informou o ID do responsável na resposta nem no payload do token. Atualize a rota de login da API.",
            );
          }

          this.setToken(response.auth_token);
          this.setResponsibleId(responsibleId);
          this.setLogin(login);
        }),
      );
  }

  getToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    return localStorage.getItem(this.tokenKey);
  }

  getResponsibleId(): number | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    const storedId = localStorage.getItem(this.responsibleIdKey);
    if (!storedId || !/^\d+$/.test(storedId)) {
      return null;
    }

    const id = Number(storedId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  getLogin(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    return localStorage.getItem(this.loginKey);
  }

  updateLogin(login: string): void {
    this.setLogin(login);
  }

  isAuthenticated(): boolean {
    return Boolean(this.getToken()) && this.getResponsibleId() !== null;
  }

  logout(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.clearStoredCredentials();
    }
  }

  private clearStoredCredentials(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.responsibleIdKey);
      localStorage.removeItem(this.loginKey);
    }
  }

  private setToken(token: string): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.tokenKey, token);
    }
  }

  private setResponsibleId(id: number): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.responsibleIdKey, String(id));
    }
  }

  private setLogin(login: string): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.loginKey, login);
    }
  }
}
