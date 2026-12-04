import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { API_CONFIG, apiUrl } from "../auth/api.config";
import { AuthService } from "../auth/auth.service";
import { AnuncioApiService } from "./anuncio-api.service";
import { AnuncioForm } from "./anuncio.model";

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
});
