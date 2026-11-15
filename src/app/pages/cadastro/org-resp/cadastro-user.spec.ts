import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { afterEach } from "vitest";

import { API_CONFIG } from "../../../auth/api.config";
import { CadastroUser } from "./cadastro-user";

describe("CadastroUser", () => {
  let component: CadastroUser;
  let fixture: ComponentFixture<CadastroUser>;
  let httpTestingController: HttpTestingController;
  let apiBaseUrl: string;

  function fillOrganizationForm(): void {
    Object.assign(component.organization, {
      razaoSocial: "Empresa Exemplo Ltda",
      nomeFantasia: "Empresa Exemplo",
      cnpj: "12.345.678/0001-99",
      ramoAtuacao: "Reciclagem",
      email: "contato@exemplo.com",
      ddd: "11",
      telefone: "99999-9999",
      tipo: "Matriz",
      logradouro: "Rua Exemplo",
      numero: "10",
      bairro: "Centro",
      uf: "SP",
      cep: "01001-000",
    });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CadastroUser],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
    apiBaseUrl = TestBed.inject(API_CONFIG).baseUrl;
    fixture = TestBed.createComponent(CadastroUser);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("advances to the responsible form without submitting the organization", () => {
    const organizationForm = fixture.nativeElement.querySelector('[aria-label="Cadastro de organização"]');
    expect(organizationForm).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[aria-label="Cadastro de responsável"]')).toBeNull();

    component.goToStep(2);
    fixture.detectChanges();

    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    expect(fixture.nativeElement.querySelector('[aria-label="Cadastro de organização"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="Cadastro de responsável"]')).toBeTruthy();
  });

  it("returns to the organization form from the responsible form", () => {
    component.goToStep(2);
    fixture.detectChanges();

    fixture.nativeElement.querySelector(".login-form-footer button").click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[aria-label="Cadastro de organização"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[aria-label="Cadastro de responsável"]')).toBeNull();
  });

  it("creates the responsible account using the returned organization ID", () => {
    fillOrganizationForm();
    component.organization.tipo = "Filial";
    Object.assign(component.responsible, {
      nome: "Pessoa Responsável",
      inscricaoFederal: "12345678900",
      cargo: "Diretora",
      login: "responsavel",
      senha: "senha-teste",
    });
    component.createResponsibleAccount();

    const organizationRequest = httpTestingController.expectOne(`${apiBaseUrl}/createOrg`);
    expect(organizationRequest.request.method).toBe("POST");
    expect(organizationRequest.request.body).toEqual({
      razao_social: "Empresa Exemplo Ltda",
      nome_fantasia: "Empresa Exemplo",
      ramo_atuacao: "Reciclagem",
      cnpj: "12345678000199",
      email: "contato@exemplo.com",
      ddd: "11",
      telefone: "999999999",
      tipo: "Filial",
      logradouro: "Rua Exemplo",
      numero: "10",
      bairro: "Centro",
      cep: "01001000",
      uf: "SP",
    });
    organizationRequest.flush({ id: "org-42" });

    const request = httpTestingController.expectOne(`${apiBaseUrl}/createAccount`);
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({
      nome: "Pessoa Responsável",
      inscricao_federal: "12345678900",
      cargo: "Diretora",
      login: "responsavel",
      senha: "senha-teste",
      ativo: true,
      organizacao: "org-42",
    });
    request.flush({});
    expect(component.registrationComplete).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Cadastro concluído");
    expect(fixture.nativeElement.textContent).toContain("Ir para o login");
  });

  it("normalizes the responsible CPF to 11 digits for the API", () => {
    fillOrganizationForm();
    Object.assign(component.responsible, {
      nome: "Pessoa Responsável",
      inscricaoFederal: "123.456.789-00",
      cargo: "Diretora",
      login: "responsavel",
      senha: "senha-teste",
    });

    component.createResponsibleAccount();
    httpTestingController.expectOne(`${apiBaseUrl}/createOrg`).flush({ id: 15 });

    const accountRequest = httpTestingController.expectOne(`${apiBaseUrl}/createAccount`);
    expect(accountRequest.request.body.inscricao_federal).toBe("12345678900");
    accountRequest.flush({});
    expect(component.registrationComplete).toBe(true);
  });

  it("validates the responsible CPF before creating the organization", () => {
    fillOrganizationForm();
    Object.assign(component.responsible, {
      nome: "Pessoa Responsável",
      inscricaoFederal: "(123) 456-7890",
      cargo: "Diretora",
      login: "responsavel",
      senha: "senha-teste",
    });

    component.createResponsibleAccount();

    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    expect(component.submitError).toContain("apenas números");
  });

  it("warns when account creation fails and retries without recreating the organization", () => {
    fillOrganizationForm();
    Object.assign(component.responsible, {
      nome: "Pessoa Responsável",
      inscricaoFederal: "12345678900",
      cargo: "Diretora",
      login: "responsavel",
      senha: "senha-teste",
    });

    component.createResponsibleAccount();
    httpTestingController
      .expectOne(`${apiBaseUrl}/createOrg`)
      .flush({ id: 15 });

    httpTestingController
      .expectOne(`${apiBaseUrl}/createAccount`)
      .flush(
        { message: "Erro: não foi possível realizar o cadastro." },
        { status: 500, statusText: "Internal Server Error" },
      );

    expect(component.submitError).toContain("organização (ID 15) foi cadastrada");
    expect(component.submitError).toContain("erro 500");
    expect(component.submitError).toContain("confira o banco ou os logs");
    expect(component.submitError).toContain("não foi possível realizar o cadastro");
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain("ID 15");

    component.createResponsibleAccount();
    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    httpTestingController
      .expectOne(`${apiBaseUrl}/createAccount`)
      .flush({});

    expect(component.registrationComplete).toBe(true);
  });

  it("does not duplicate an organization when the API omits its ID", () => {
    fillOrganizationForm();
    component.responsible.nome = "Responsável";
    component.responsible.inscricaoFederal = "12345678900";
    component.responsible.cargo = "Diretor";
    component.responsible.login = "diretor";
    component.responsible.senha = "senha";
    component.createResponsibleAccount();
    httpTestingController
      .expectOne(`${apiBaseUrl}/createOrg`)
      .flush({});

    expect(component.currentStep).toBe(1);
    expect(component.submitError).toContain("não retornou o ID");
    httpTestingController.expectNone(`${apiBaseUrl}/createAccount`);

    component.createResponsibleAccount();

    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    expect(component.submitError).toContain("Não tente cadastrar novamente");
  });

  it("normalizes registration values and does not retry an uncertain server error", () => {
    fillOrganizationForm();
    component.responsible.nome = "Responsável";
    component.responsible.inscricaoFederal = "12345678900";
    component.responsible.cargo = "Diretor";
    component.responsible.login = "diretor";
    component.responsible.senha = "senha";

    component.createResponsibleAccount();
    httpTestingController
      .expectOne(`${apiBaseUrl}/createOrg`)
      .flush(
        { message: "Erro: não foi possível cadastrar a organização." },
        { status: 500, statusText: "Internal Server Error" },
      );

    expect(component.submitError).toContain("erro 500");
    expect(component.submitError).toContain("Não envie novamente");

    component.createResponsibleAccount();
    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    expect(component.submitError).toContain("já foi enviado");
  });

  it("does not send formatted field values that exceed API column limits", () => {
    fillOrganizationForm();
    component.organization.razaoSocial = "R".repeat(46);
    component.responsible.nome = "Responsável";
    component.responsible.inscricaoFederal = "12345678900";
    component.responsible.cargo = "Diretor";
    component.responsible.login = "diretor";
    component.responsible.senha = "senha";

    component.createResponsibleAccount();

    httpTestingController.expectNone(`${apiBaseUrl}/createOrg`);
    expect(component.submitError).toContain("Razão Social");
  });

  it("fills the address fields from Brasil API when the CEP is valid", () => {
    component.organization.cep = "11310-060";

    component.lookupAddressByCep();

    const request = httpTestingController.expectOne(
      "https://brasilapi.com.br/api/cep/v1/11310060",
    );
    expect(request.request.method).toBe("GET");
    request.flush({
      street: "Frei Gaspar",
      neighborhood: "Centro",
      city: "São Vicente",
      state: "SP",
    });

    expect(component.organization.logradouro).toBe("Frei Gaspar");
    expect(component.organization.bairro).toBe("Centro");
    expect(component.organization.uf).toBe("SP");
    expect(component.cepLookupMessage).toBe("Endereço preenchido pelo CEP.");
    expect(component.isLookingUpCep).toBe(false);
  });

  it("does not call Brasil API when the CEP does not have eight digits", () => {
    component.organization.cep = "1234";

    component.lookupAddressByCep();

    httpTestingController.expectNone(
      (request) => request.url.startsWith("https://brasilapi.com.br/"),
    );
    expect(component.cepLookupError).toBe("Informe um CEP válido com 8 dígitos.");
    expect(component.isLookingUpCep).toBe(false);
  });

  it("shows an error when Brasil API cannot find the CEP", () => {
    component.organization.cep = "00000-000";

    component.lookupAddressByCep();

    const request = httpTestingController.expectOne(
      "https://brasilapi.com.br/api/cep/v1/00000000",
    );
    request.flush({ message: "CEP not found" }, { status: 404, statusText: "Not Found" });

    expect(component.cepLookupError).toBe(
      "Não foi possível consultar o CEP. Confira o número e tente novamente.",
    );
    expect(component.isLookingUpCep).toBe(false);
  });
});
