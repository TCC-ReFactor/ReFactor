import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { API_CONFIG, apiUrl } from "./api.config";
import { AuthService } from "./auth.service";
import { AccountService, UserAd } from "./account.service";

describe("AccountService", () => {
  let service: AccountService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: {} },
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
});
