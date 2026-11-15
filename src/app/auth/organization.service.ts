import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { API_CONFIG, apiUrl } from "./api.config";

export interface CreateOrganizationRequest {
  razao_social: string;
  nome_fantasia: string;
  ramo_atuacao: string;
  cnpj: string;
  email: string;
  ddd: string;
  telefone: string;
  tipo: "Matriz" | "Filial";
  logradouro: string;
  numero: string;
  bairro: string;
  cep: string;
  uf: string;
}

export interface CreateOrganizationResponse {
  id?: string | number;
  message?: string;
}

export interface CreateAccountRequest {
  nome: string;
  inscricao_federal: string;
  cargo: string;
  login: string;
  senha: string;
  ativo: true;
  organizacao: string | number;
}

@Injectable({ providedIn: "root" })
export class OrganizationService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);

  createOrganization(
    organization: CreateOrganizationRequest,
  ): Observable<CreateOrganizationResponse> {
    return this.http.post<CreateOrganizationResponse>(
      apiUrl(this.apiConfig, this.apiConfig.endpoints.createOrganization),
      organization,
    );
  }

  createAccount(account: CreateAccountRequest): Observable<unknown> {
    return this.http.post(
      apiUrl(this.apiConfig, this.apiConfig.endpoints.createAccount),
      account,
    );
  }
}
