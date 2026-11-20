import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AuthService } from "../../auth/auth.service";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ADS, Ad, formatBRL, initials } from "./ads-data";
import { TemaService } from "../../tema.service";

@Component({
  selector: "app-ad-detail",
  imports: [FormsModule, RouterLink],
  templateUrl: "./ad-detail.html",
  styleUrl: "./feed.css",
})
export class AdDetail {
  private readonly route = inject(ActivatedRoute);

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

  readonly ad: Ad | undefined = ADS.find((item) => item.id === this.route.snapshot.paramMap.get("id"));
  readonly photoIndexes = [0, 1, 2];
  readonly currentPhoto = signal(0);
  readonly searchTerm = signal("");
  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly temaEscuro = this.tema.escuro;

  formatBRL = formatBRL;
  initials = initials;

  changePhoto(index: number): void {
    this.currentPhoto.set((index + this.photoIndexes.length) % this.photoIndexes.length);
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
