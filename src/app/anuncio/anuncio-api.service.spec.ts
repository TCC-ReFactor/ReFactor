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
      apiUrl(config, "/announcementEditView/anuncio-42/15"),
    );
    request.flush({
      result: {
        id: "anuncio-42",
        titulo: "Anúncio do perfil",
        descricao: "",
        imagens: [{ url: "https://images.example/ad.png", public_id: "ad-image" }],
      },
    });

    expect(anuncio?.id).toBe("anuncio-42");
    expect(anuncio?.titulo).toBe("Anúncio do perfil");
    expect(anuncio?.fotos).toEqual(["https://images.example/ad.png"]);
    expect(anuncio?.arquivosFotos).toEqual([null]);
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
    const anuncio = novoAnuncio();
    const image = new File(["image"], "ad.png", { type: "image/png" });
    anuncio.titulo = "Notebook";
    anuncio.arquivosFotos = [image];
    service.criar(anuncio).subscribe();

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/createAnnouncement/15"));
    expect(request.request.method).toBe("POST");
    const body = request.request.body as FormData;
    expect(body.get("id_responsavel")).toBe("15");
    expect(body.get("titulo")).toBe("Notebook");
    expect((body.get("imagens") as File).name).toBe(image.name);
    expect(body.has("fotos")).toBe(false);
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

  it("adds new announcement images as multipart files during editing", () => {
    const anuncio = novoAnuncio();
    const existingPhoto = "https://images.example/existing.png";
    const newImage = new File(["image"], "new.png", { type: "image/png" });
    anuncio.fotos = [existingPhoto, "data:image/png;base64,preview"];
    anuncio.arquivosFotos = [null, newImage];
    service.atualizar("anuncio-42", anuncio).subscribe();

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/editAnnouncement/anuncio-42/15"));
    expect(request.request.method).toBe("PUT");
    const body = request.request.body as FormData;
    expect((body.get("imagens") as File).name).toBe(newImage.name);
    expect(body.has("fotos")).toBe(false);
    request.flush(null);
  });
});
