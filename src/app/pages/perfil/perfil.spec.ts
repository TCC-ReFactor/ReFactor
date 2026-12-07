import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, provideRouter } from "@angular/router";
import { of } from "rxjs";
import { vi } from "vitest";
import { AccountService, UpdateProfileRequest } from "../../auth/account.service";
import { AuthService } from "../../auth/auth.service";

import { Perfil } from "./perfil";

describe("Perfil", () => {
  let component: Perfil;
  let fixture: ComponentFixture<Perfil>;
  let requestedIds: Array<number | string>;
  let profileRouteId: string | null;
  let profileUpdates: UpdateProfileRequest[];
  let updatedLogins: string[];
  let deletedAds: Array<{ id: string | number; responsibleId: string | number }>;
  let uploadedOrganizationImages: Array<{ id: number | string; image: File }>;

  beforeEach(async () => {
    requestedIds = [];
    profileRouteId = null;
    profileUpdates = [];
    updatedLogins = [];
    deletedAds = [];
    uploadedOrganizationImages = [];
    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => profileRouteId } } },
        },
        {
          provide: AccountService,
          useValue: {
            getMyProfile: (id: number | string) => {
              requestedIds.push(id);
              return of({
                id,
                login: "usuario-teste",
                nome: "Usuário teste",
                organizationImage: "https://images.example/org.png",
              });
            },
            getMyAds: (id: number | string) => {
              requestedIds.push(id);
              return of([
                {
                  id: "anuncio-teste",
                  title: "Notebook de teste",
                  description: "Anúncio para validar a edição.",
                  price: 1200,
                },
              ]);
            },
            updateMyProfile: (_id: number, changes: UpdateProfileRequest) => {
              profileUpdates.push(changes);
              return of(changes);
            },
            deleteMyAd: (id: string | number, responsibleId: string | number) => {
              deletedAds.push({ id, responsibleId });
              return of(null);
            },
            updateOrganizationImage: (id: number | string, image: File) => {
              uploadedOrganizationImages.push({ id, image });
              return of({ imagem: "https://images.example/new-org.png" });
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            logout: () => undefined,
            getResponsibleId: () => 15,
            updateLogin: (login: string) => updatedLogins.push(login),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Perfil);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("keeps the colored cover and only provides an image selector for the profile photo", () => {
    fixture.detectChanges();

    const photoInput: HTMLInputElement = fixture.nativeElement.querySelector("#upload-foto");

    expect(photoInput).toBeTruthy();
    expect(photoInput.accept).toBe("image/*");
    expect(fixture.nativeElement.querySelector(".perfil-capa")).toBeTruthy();
    expect(fixture.nativeElement.querySelector("#upload-capa")).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain("Alterar capa");
  });

  it("shows an edit link for each ad", () => {
    fixture.detectChanges();

    const editLink: HTMLAnchorElement = fixture.nativeElement.querySelector(".anuncio__editar");
    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector(".anuncio__excluir");

    expect(editLink).toBeTruthy();
    expect(editLink.textContent).toContain("Editar anúncio");
    expect(editLink.getAttribute("href")).toBe("/anuncios/anuncio-teste/editar");
    expect(deleteButton).toBeTruthy();
  });

  it("loads and updates the persisted profile image", () => {
    const image = new File(["image"], "organization.png", { type: "image/png" });
    const input = document.createElement("input");
    input.type = "file";
    Object.defineProperty(input, "files", { value: [image] });

    expect(component.foto).toBe("https://images.example/org.png");
    component.selecionarFoto({ target: input } as unknown as Event);

    expect(uploadedOrganizationImages).toEqual([{ id: 15, image }]);
    expect(component.foto).toBe("https://images.example/new-org.png");
  });

  it("deletes an own ad after confirmation and removes it from the profile", () => {
    const confirmSpy = vi.spyOn(globalThis, "confirm").mockReturnValue(true);

    component.excluirAnuncio(component.ads[0]);

    expect(deletedAds).toEqual([{ id: "anuncio-teste", responsibleId: 15 }]);
    expect(component.ads).toHaveLength(0);
    confirmSpy.mockRestore();
  });

  it("requests profile and ads using the logged-in responsible ID", () => {
    fixture.detectChanges();

    expect(requestedIds).toEqual([15, 15]);
  });

  it("loads the requested public profile and hides owner-only actions", async () => {
    fixture.destroy();
    requestedIds = [];
    profileRouteId = "27";
    fixture = TestBed.createComponent(Perfil);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(requestedIds).toEqual(["27", "27"]);
    expect(component.isOwnProfile).toBe(false);
    expect(fixture.nativeElement.querySelector(".perfil-acao")).toBeTruthy();
    expect(fixture.nativeElement.querySelector(".anuncio__editar")).toBeNull();
    expect(fixture.nativeElement.querySelector(".anuncio__excluir")).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain("CPF");
  });

  it("saves responsible registration fields and omits an unchanged password", () => {
    component.profile = {
      id: 15,
      nome: "Usuário teste",
      cargo: "Diretor",
      login: "usuario-teste",
      inscricao_federal: "12345678900",
      email: "contato@exemplo.com",
    };
    component.abrirEdicao();
    component.edicao.nome = "Nome atualizado";
    component.edicao.inscricao_federal = "123.456.789-00";
    component.edicao.login = "novo-login";
    component.salvarEdicao();

    expect(profileUpdates).toEqual([
      {
        nome: "Nome atualizado",
        inscricao_federal: "12345678900",
        cargo: "Diretor",
        login: "novo-login",
        email: "contato@exemplo.com",
      },
    ]);
    expect(updatedLogins).toEqual(["novo-login"]);
    expect(component.profile?.login).toBe("novo-login");
  });

  it("requires matching confirmation before sending a new password", () => {
    component.profile = {
      id: 15,
      nome: "Usuário teste",
      cargo: "Diretor",
      login: "usuario-teste",
      inscricao_federal: "12345678900",
    };
    component.abrirEdicao();
    component.edicao.senhaAtual = "senha-atual";
    component.edicao.senha = "nova-senha";
    component.edicao.confirmarSenha = "senha-diferente";
    component.salvarEdicao();

    expect(profileUpdates).toHaveLength(0);
    expect(component.erroEdicao).toContain("confirmação da senha");
  });

  it("sends a new password only after matching confirmation", () => {
    component.profile = {
      id: 15,
      nome: "Usuário teste",
      cargo: "Diretor",
      login: "usuario-teste",
      inscricao_federal: "12345678900",
    };
    component.abrirEdicao();
    component.edicao.senhaAtual = "senha-atual";
    component.edicao.senha = "nova-senha";
    component.edicao.confirmarSenha = "nova-senha";
    component.salvarEdicao();

    expect(profileUpdates).toHaveLength(1);
    expect(profileUpdates[0].senha_atual).toBe("senha-atual");
    expect(profileUpdates[0].senha).toBe("nova-senha");
  });

  it("requires the current password before changing it", () => {
    component.profile = {
      id: 15,
      nome: "Usuário teste",
      cargo: "Diretor",
      login: "usuario-teste",
      inscricao_federal: "12345678900",
    };
    component.abrirEdicao();
    component.edicao.senha = "nova-senha";
    component.edicao.confirmarSenha = "nova-senha";
    component.salvarEdicao();

    expect(profileUpdates).toHaveLength(0);
    expect(component.erroEdicao).toContain("senha atual");
  });
});
