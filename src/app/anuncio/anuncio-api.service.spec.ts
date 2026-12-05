import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { API_CONFIG, apiUrl } from "../auth/api.config";
import { AuthService } from "../auth/auth.service";
import { AnuncioApiService } from "./anuncio-api.service";
import { AnuncioFeedItem, AnuncioForm, novoAnuncio } from "./anuncio.model";

describe("AnuncioApiService", () => {
  let service: AnuncioApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getResponsibleId: () => 15 } },
      ],
    });
    service = TestBed.inject(AnuncioApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it("requests the selected ad with the logged-in responsible ID", () => {
    let anuncio: AnuncioForm | undefined;
    service.obter("anuncio-42").subscribe((result) => (anuncio = result));

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(
      apiUrl(config, "/AnnouncementEditView/anuncio-42/15"),
    );
    request.flush({ id: "anuncio-42", titulo: "Anúncio do perfil", descricao: "" });

    expect(anuncio?.id).toBe("anuncio-42");
    expect(anuncio?.titulo).toBe("Anúncio do perfil");
  });

  it("extracts announcements from the carousel response object", () => {
    let anuncios: AnuncioFeedItem[] | undefined;
    service.obterAnunciosCarrossel().subscribe((result) => (anuncios = result));

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/announcementsCarousel"));
    request.flush({ announcements: [{ id: "anuncio-42", titulo: "Anúncio do carrossel" }] });

    expect(anuncios).toEqual([{ id: "anuncio-42", titulo: "Anúncio do carrossel" }]);
  });

  it("creates an announcement using the responsible ID in the route", () => {
    service.criar(novoAnuncio()).subscribe();

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/createAnnouncement/15"));
    expect(request.request.method).toBe("POST");
    expect(request.request.body.id_responsavel).toBe(15);
    request.flush({ id: "anuncio-42" });
  });

  it("updates an announcement using its ID and the responsible ID in the route", () => {
    let updated: AnuncioForm | undefined;
    service.atualizar("anuncio-42", novoAnuncio()).subscribe((result) => (updated = result));

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(
      apiUrl(config, "/editAnnouncement/anuncio-42/15"),
    );
    expect(request.request.method).toBe("PUT");
    request.flush(null);

    expect(updated?.titulo).toBe("");
  });
});
