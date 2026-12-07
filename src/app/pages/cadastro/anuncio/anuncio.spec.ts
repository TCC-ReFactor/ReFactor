import { provideHttpClient } from "@angular/common/http";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";

import { Anuncio } from "./anuncio";

describe("Anuncio", () => {
  let component: Anuncio;
  let fixture: ComponentFixture<Anuncio>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Anuncio],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Anuncio);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("keeps uploaded image files in the draft while moving through the form", () => {
    const image = new File(["image"], "ad.png", { type: "image/png" });
    component.dados.fotos = ["data:image/png;base64,preview"];
    component.dados.arquivosFotos = [image];

    component.sincronizar();

    expect(TestBed.inject(AnuncioRascunhoService).anuncio().arquivosFotos).toEqual([image]);
  });
});
