import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { ChangeDetectorRef, Component, DestroyRef, inject, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Subscription } from "rxjs";
import {
  CreateAccountRequest,
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  OrganizationService,
} from "../../../auth/organization.service";
import { TemaService } from "../../../tema.service";

interface BrasilApiCepResponse {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

@Component({
  selector: "app-cadastro-user",
  imports: [FormsModule, RouterLink],
  templateUrl: "./cadastro-user.html",
  styleUrls: [
    "./cadastro-user.css"
  ],
  host: { "[class.escuro]": "escuro()" },
})
export class CadastroUser {
  private readonly http = inject(HttpClient);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly organizationService = inject(OrganizationService);
  private cepLookupRequest: Subscription | null = null;

  currentStep: 1 | 2 = 1;
  isLookingUpCep = false;
  isSubmitting = false;
  registrationComplete = false;
  submitError = "";
  cepLookupMessage = "";
  cepLookupError = "";
  private organizationId: string | number | null = null;
  private organizationCreationAttempted = false;
  private organizationCreated = false;
  organization = {
    razaoSocial: "",
    nomeFantasia: "",
    cnpj: "",
    ramoAtuacao: "",
    email: "",
    ddd: "",
    telefone: "",
    tipo: "" as "" | "Matriz" | "Filial",
    logradouro: "",
    numero: "",
    bairro: "",
    uf: "",
    cep: "",
  };
  responsible = {
    nome: "",
    inscricaoFederal: "",
    cargo: "",
    login: "",
    senha: "",
  };

  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly escuro = this.tema.escuro;

  alternarTema(): void {
    this.tema.alternar();
  }

  goToStep(step: 1 | 2): void {
    this.currentStep = step;
    this.submitError = "";
  }

  /** "Avançar" da etapa da organização: só segue com os campos obrigatórios preenchidos. */
  avancarOrganizacao(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.submitError = "Preencha todos os campos da organização para avançar.";
      return;
    }
    if (!this.organization.tipo) {
      this.submitError = "Selecione se a organização é Matriz ou Filial.";
      return;
    }
    this.goToStep(2);
  }

  createResponsibleAccount(): void {
    if (this.isSubmitting) {
      return;
    }

    if (!this.organization.tipo) {
      this.submitError = "Selecione o tipo da organização antes de continuar.";
      this.currentStep = 1;
      return;
    }

    const validationError = this.validateOrganization();
    if (validationError) {
      this.submitError = validationError;
      this.currentStep = 1;
      return;
    }

    const responsibleValidationError = this.validateResponsible();
    if (responsibleValidationError) {
      this.submitError = responsibleValidationError;
      return;
    }

    if (this.organizationId !== null) {
      this.submitResponsibleAccount();
      return;
    }

    if (this.organizationCreated) {
      this.submitError =
        "A organização já foi criada, mas a API não retornou o ID. Não tente cadastrar novamente para evitar duplicá-la; a API precisa retornar o campo id.";
      return;
    }

    if (this.organizationCreationAttempted) {
      this.submitError =
        "O cadastro da organização já foi enviado e não foi possível confirmar o resultado. Para evitar uma duplicação, não enviaremos novamente.";
      return;
    }

    this.submitError = "";
    this.isSubmitting = true;
    this.organizationCreationAttempted = true;

    this.organizationService
      .createOrganization(this.organizationRequest())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: CreateOrganizationResponse) => {
          this.organizationCreated = true;
          const id = response?.id;
          if (
            (typeof id !== "string" && typeof id !== "number") ||
            (typeof id === "string" && !id.trim())
          ) {
            this.submitError =
              "A organização foi criada, mas a API não retornou o ID necessário para cadastrar o responsável. Não tente cadastrar novamente para evitar duplicá-la.";
            this.isSubmitting = false;
            this.changeDetectorRef.markForCheck();
            return;
          }

          this.organizationId = id;
          this.submitResponsibleAccount();
        },
        error: (error: unknown) => {
          console.error("Erro ao cadastrar organização:", error);
          if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500) {
            this.organizationCreationAttempted = false;
          }
          this.submitError = this.getOrganizationErrorMessage(error);
          this.isSubmitting = false;
          this.changeDetectorRef.markForCheck();
        },
      });
  }

  private organizationRequest(): CreateOrganizationRequest {
    return {
      razao_social: this.organization.razaoSocial.trim(),
      nome_fantasia: this.organization.nomeFantasia.trim(),
      ramo_atuacao: this.organization.ramoAtuacao.trim(),
      cnpj: this.organization.cnpj.replace(/\D/g, ""),
      email: this.organization.email.trim(),
      ddd: this.organization.ddd.replace(/\D/g, ""),
      telefone: this.organization.telefone.replace(/\D/g, ""),
      tipo: this.organization.tipo as "Matriz" | "Filial",
      logradouro: this.organization.logradouro.trim(),
      numero: this.organization.numero.trim(),
      bairro: this.organization.bairro.trim(),
      cep: this.organization.cep.replace(/\D/g, ""),
      uf: this.organization.uf.trim().toUpperCase(),
    };
  }

  private validateOrganization(): string | null {
    const request = this.organizationRequest();
    const requiredFields: Array<[string, string]> = [
      ["Razão Social", request.razao_social],
      ["Nome Fantasia", request.nome_fantasia],
      ["Ramo de Atuação", request.ramo_atuacao],
      ["E-mail", request.email],
      ["Logradouro", request.logradouro],
      ["Número", request.numero],
      ["Bairro", request.bairro],
    ];
    const missing = requiredFields.find(([, value]) => !value);
    if (missing) {
      return `Preencha o campo ${missing[0]}.`;
    }

    const lengthLimits: Array<[string, string, number]> = [
      ["Razão Social", request.razao_social, 45],
      ["Nome Fantasia", request.nome_fantasia, 45],
      ["Ramo de Atuação", request.ramo_atuacao, 45],
      ["E-mail", request.email, 45],
      ["Logradouro", request.logradouro, 45],
      ["Número", request.numero, 6],
      ["Bairro", request.bairro, 45],
    ];

    const exceeded = lengthLimits.find(([, value, limit]) => value.length > limit);
    if (exceeded) {
      return `${exceeded[0]} deve ter no máximo ${exceeded[2]} caracteres.`;
    }

    if (request.cnpj.length !== 14) {
      return "Informe um CNPJ com 14 dígitos.";
    }
    if (request.ddd.length !== 2) {
      return "Informe o DDD com 2 dígitos.";
    }
    if (request.telefone.length < 8 || request.telefone.length > 9) {
      return "Informe um telefone com 8 ou 9 dígitos, sem contar o DDD.";
    }
    if (request.cep.length !== 8) {
      return "Informe um CEP com 8 dígitos.";
    }
    if (request.uf.length !== 2) {
      return "Informe a UF com 2 letras.";
    }

    return null;
  }

  private validateResponsible(): string | null {
    const inscricaoFederal = this.responsible.inscricaoFederal.trim();
    if (!/^[\d.\-\s]+$/.test(inscricaoFederal)) {
      return "A inscrição federal deve conter apenas números, pontos ou hífen.";
    }

    if (inscricaoFederal.replace(/\D/g, "").length !== 11) {
      return "A inscrição federal do responsável deve conter 11 dígitos (CPF).";
    }

    return null;
  }

  private getOrganizationErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage = error.error?.message;
      const detail =
        typeof apiMessage === "string" && apiMessage.trim()
          ? ` ${apiMessage.trim()}`
          : "";

      if (error.status >= 500) {
        return `A API retornou erro ${error.status}.${detail} A organização pode ter sido salva parcialmente. Não envie novamente; confira os logs da API antes de tentar outra vez.`;
      }

      return `Não foi possível cadastrar a organização (erro ${error.status}).${detail}`;
    }

    return "Não foi possível confirmar o cadastro da organização. Para evitar duplicação, não envie novamente antes de verificar o resultado na API.";
  }

  private submitResponsibleAccount(): void {
    const organizationId = this.organizationId;
    if (organizationId === null) {
      this.submitError =
        "Não foi possível obter o ID da organização para cadastrar o responsável.";
      this.isSubmitting = false;
      return;
    }

    const request: CreateAccountRequest = {
      nome: this.responsible.nome.trim(),
      inscricao_federal: this.responsible.inscricaoFederal.replace(/\D/g, ""),
      cargo: this.responsible.cargo.trim(),
      login: this.responsible.login.trim(),
      senha: this.responsible.senha,
      ativo: true,
      organizacao: organizationId,
    };

    this.organizationService
      .createAccount(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.registrationComplete = true;
          this.isSubmitting = false;
          this.changeDetectorRef.markForCheck();
        },
        error: (error: unknown) => {
          console.error("Erro ao cadastrar responsável:", error);
          this.submitError = this.getResponsibleErrorMessage(error, organizationId);
          this.isSubmitting = false;
          this.changeDetectorRef.markForCheck();
        },
      });
  }

  private getResponsibleErrorMessage(error: unknown, organizationId: string | number): string {
    const apiDetail =
      error instanceof HttpErrorResponse &&
      typeof error.error?.message === "string" &&
      error.error.message.trim()
        ? ` Detalhe da API: ${error.error.message.trim()}`
        : "";
    const status =
      error instanceof HttpErrorResponse && error.status
        ? ` (erro ${error.status})`
        : "";

    return `A organização (ID ${organizationId}) foi cadastrada, mas não foi possível confirmar o cadastro do responsável${status}. A API pode ter salvo os dados parcialmente; confira o banco ou os logs antes de tentar novamente. A organização não será enviada de novo.${apiDetail}`;
  }

  lookupAddressByCep(): void {
    const cep = this.organization.cep.replace(/\D/g, "");
    this.cepLookupRequest?.unsubscribe();
    this.cepLookupMessage = "";
    this.cepLookupError = "";

    if (!cep) {
      this.isLookingUpCep = false;
      return;
    }

    if (cep.length !== 8) {
      this.isLookingUpCep = false;
      this.cepLookupError = "Informe um CEP válido com 8 dígitos.";
      return;
    }

    this.isLookingUpCep = true;
    this.cepLookupRequest = this.http
      .get<BrasilApiCepResponse>(`https://brasilapi.com.br/api/cep/v1/${cep}`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (address: BrasilApiCepResponse) => {
          this.organization.logradouro = address.street;
          this.organization.bairro = address.neighborhood;
          this.organization.uf = address.state;
          this.cepLookupMessage = "Endereço preenchido pelo CEP.";
          this.isLookingUpCep = false;
          this.changeDetectorRef.markForCheck();
        },
        error: (error: unknown) => {
          console.error("Erro ao consultar CEP na Brasil API:", error);
          this.cepLookupError =
            "Não foi possível consultar o CEP. Confira o número e tente novamente.";
          this.isLookingUpCep = false;
          this.changeDetectorRef.markForCheck();
        },
      });
  }
}
