import { Component, OnInit, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AuthService } from "../../auth/auth.service";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../anuncio/anuncio-api.service";
import { Ad, CONDITION_LABELS, anuncioParaFeed, formatBRL, initials } from "./ads-data";
import { TemaService } from "../../tema.service";

@Component({
  selector: "app-ad-detail",
  imports: [FormsModule, RouterLink],
  templateUrl: "./ad-detail.html",
  styleUrl: "./feed.css",
})
export class AdDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly anuncioApi = inject(AnuncioApiService);

  /** Iniciais de quem está logado, para o avatar do topo (ex.: "admin@technova" → "AD"). */
  readonly minhasIniciais = (inject(AuthService).getLogin() ?? "")
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte, _i, partes) => (partes.length === 1 ? parte.slice(0, 2) : parte[0]))
    .join("")
    .toUpperCase() || "EU";
  private readonly router = inject(Router);

  readonly ad = signal<Ad | undefined>(undefined);
  readonly loadingAd = signal(true);
  readonly adError = signal<string | null>(null);
  readonly shareFeedback = signal<{ message: string; error: boolean } | null>(null);
  readonly currentPhoto = signal(0);
  readonly searchTerm = signal("");
  readonly conditionLabels = CONDITION_LABELS;
  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly temaEscuro = this.tema.escuro;

  formatBRL = formatBRL;
  initials = initials;

  ngOnInit(): void {
    this.carregarAnuncio();
  }

  carregarAnuncio(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (!id) {
      this.loadingAd.set(false);
      return;
    }

    this.loadingAd.set(true);
    this.adError.set(null);
    this.anuncioApi.buscarNoFeed(id).subscribe({
      next: (anuncio) => {
        this.ad.set(anuncio ? anuncioParaFeed(anuncio) : undefined);
        this.loadingAd.set(false);
      },
      error: (error: unknown) => {
        console.error("Não foi possível carregar o anúncio.", error);
        this.adError.set("Não foi possível carregar o anúncio. Tente novamente.");
        this.loadingAd.set(false);
      },
    });
  }

  changePhoto(index: number): void {
    this.currentPhoto.set(index);
  }

  async compartilhar(anuncio: Ad): Promise<void> {
    this.shareFeedback.set(null);
    const title = `${anuncio.title} | ReFactor`;
    const url = `${location.origin}/ad-detail/${encodeURIComponent(anuncio.id)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title, text: anuncio.description, url });
        return;
      }

      await navigator.clipboard.writeText(`${title}\n${url}`);
      this.shareFeedback.set({
        message: "Link do anúncio copiado! É só colar onde quiser compartilhar.",
        error: false,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      this.shareFeedback.set({
        message: "Não foi possível compartilhar o anúncio neste navegador.",
        error: true,
      });
    }
  }

  toggleTheme(): void {
    this.tema.alternar();
  }

  search(): void {
    void this.router.navigate(["/feed"], {
      queryParams: this.searchTerm().trim() ? { q: this.searchTerm().trim() } : {},
    });
  }
}
