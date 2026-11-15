import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";
import { AccountService } from "../../auth/account.service";
import { AuthService } from "../../auth/auth.service";

import { Perfil } from "./perfil";

describe("Perfil", () => {
  let component: Perfil;
  let fixture: ComponentFixture<Perfil>;
  let requestedIds: number[];

  beforeEach(async () => {
    requestedIds = [];
    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [
        provideRouter([]),
        {
          provide: AccountService,
          useValue: {
            getMyProfile: (id: number) => {
              requestedIds.push(id);
              return of({ id, login: "usuario-teste", nome: "Usuário teste" });
            },
            getMyAds: (id: number) => {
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
          },
        },
        {
          provide: AuthService,
          useValue: { logout: () => undefined, getResponsibleId: () => 15 },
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

  it("provides image selectors for the profile photo and cover", () => {
    fixture.detectChanges();

    const photoInput: HTMLInputElement = fixture.nativeElement.querySelector("#upload-foto");
    const coverInput: HTMLInputElement = fixture.nativeElement.querySelector("#upload-capa");

    expect(photoInput).toBeTruthy();
    expect(photoInput.accept).toBe("image/*");
    expect(coverInput).toBeTruthy();
    expect(coverInput.accept).toBe("image/*");
  });

  it("shows an edit link for each ad", () => {
    fixture.detectChanges();

    const editLink: HTMLAnchorElement = fixture.nativeElement.querySelector(".anuncio__editar");

    expect(editLink).toBeTruthy();
    expect(editLink.textContent).toContain("Editar anúncio");
    expect(editLink.getAttribute("href")).toBe("/anuncios/anuncio-teste/editar");
  });

  it("requests profile and ads using the logged-in responsible ID", () => {
    fixture.detectChanges();

    expect(requestedIds).toEqual([15, 15]);
  });
});
