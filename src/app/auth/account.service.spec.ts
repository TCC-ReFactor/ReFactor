import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { API_CONFIG, apiUrl } from "./api.config";
import { AuthService } from "./auth.service";
import { AccountService, UserAd, UserProfile } from "./account.service";

describe("AccountService", () => {
  let service: AccountService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getResponsibleId: () => 15, getLogin: () => "teste" } },
      ],
    });
    service = TestBed.inject(AccountService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it("preserves the announcement ID returned by the profile endpoint", () => {
    let ads: UserAd[] | undefined;

    service.getMyAds(15).subscribe((result) => (ads = result));

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/announcementsPage/15"));
    request.flush({
      result: [
        {
          anuncio: {
            anuncio_id: "anuncio-do-perfil",
            titulo: "Notebook do perfil",
            descricao: "Anúncio listado no perfil",
          },
        },
      ],
    });

    expect(ads).toHaveLength(1);
    expect(ads?.[0].id).toBe("anuncio-do-perfil");
  });

  it("deletes an announcement using its ID and responsible ID", () => {
    service.deleteMyAd("anuncio-42", 15).subscribe();

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/deleteAnnouncement/anuncio-42/15"));
    expect(request.request.method).toBe("DELETE");
    request.flush(null);
  });

  it("gets the organization image from the profile response", () => {
    let profile: UserProfile | undefined;
    service.getMyProfile(15).subscribe((result) => (profile = result));

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/profile/15"));
    request.flush({
      result: { id: 15, nome: "Usuário teste", id_organizacao: { id: 4 } },
      organization: { imagem: "https://images.example/org.png" },
    });

    expect(profile!.organizationImage).toBe("https://images.example/org.png");
  });

  it("uploads the organization image as multipart form data", () => {
    const image = new File(["image"], "organization.png", { type: "image/png" });
    let uploadedImage: string | undefined;
    service.updateOrganizationImage(15, image).subscribe((response) => {
      uploadedImage = response.imagem;
    });

    const config = TestBed.inject(API_CONFIG);
    const request = http.expectOne(apiUrl(config, "/organizationImage/15"));
    expect(request.request.method).toBe("PUT");
    expect(((request.request.body as FormData).get("imagem") as File).name).toBe(image.name);
    request.flush({ imagem: "https://images.example/new-org.png" });

    expect(uploadedImage).toBe("https://images.example/new-org.png");
  });
});
