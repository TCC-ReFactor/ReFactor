import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AuthService } from "../../auth/auth.service";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../anuncio/anuncio-api.service";
import { TAMANHO_PAGINA_FEED } from "../../anuncio/anuncio.model";
import {
  Ad,
  AdCategory,
  AdCondition,
  AdSortOrder,
  CONDITION_LABELS,
  PriceSortOrder,
  anuncioParaFeed,
  formatBRL,
  initials,
} from "./ads-data";
import { TemaService } from "../../tema.service";

@Component({
  selector: "app-feed",
  imports: [FormsModule, RouterLink],
  templateUrl: "./feed.html",
  styleUrl: "./feed.css",
})
export class Feed implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly anuncioApi = inject(AnuncioApiService);

  /** Iniciais de quem está logado, para o avatar do topo (ex.: "admin@technova" → "AD"). */
  readonly minhasIniciais = (this.auth.getLogin() ?? "")
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte, _i, partes) => (partes.length === 1 ? parte.slice(0, 2) : parte[0]))
    .join("")
    .toUpperCase() || "EU";

  readonly ads = signal<Ad[]>([]);
  readonly loadingAds = signal(false);
  readonly feedError = signal<string | null>(null);
  readonly hasMoreAds = signal(true);
  readonly conditionLabels = CONDITION_LABELS;
  readonly categories: { value: AdCategory; label: string }[] = [
    { value: "notebook", label: "Notebook" },
    { value: "desktop", label: "Desktop" },
    { value: "monitores", label: "Monitores" },
    { value: "componentes", label: "Componentes" },
    { value: "perifericos", label: "Periféricos" },
  ];
  readonly conditions: { value: AdCondition; label: string }[] = [
    { value: "novo", label: "Novo" },
    { value: "seminovo", label: "Seminovo" },
    { value: "usado", label: "Usado" },
    { value: "avarias", label: "Com avarias" },
  ];

  readonly searchTerm = signal(this.route.snapshot.queryParamMap.get("q") ?? "");
  readonly sortOrder = signal<AdSortOrder>("relevantes");
  readonly priceOrder = signal<PriceSortOrder>("padrao");
  readonly currentPage = signal(1);
  readonly selectedCategories = signal(new Set<AdCategory>(this.categories.map(({ value }) => value)));
  readonly selectedConditions = signal(new Set<AdCondition>(this.conditions.map(({ value }) => value)));
  private page = 1;
  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly temaEscuro = this.tema.escuro;

  readonly hasPricedAds = computed(() => this.ads().some((ad) => ad.price !== undefined));
  readonly filteredAds = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase("pt-BR");
    const categories = this.selectedCategories();
    const conditions = this.selectedConditions();

    const filtered = this.ads().filter((ad) => {
      const matchesTerm = !term || `${ad.title} ${ad.description} ${ad.op}`.toLocaleLowerCase("pt-BR").includes(term);
      const matchesCategory = !ad.categoria
        ? categories.size === this.categories.length
        : categories.has(ad.categoria);
      const matchesCondition = !ad.condicao
        ? conditions.size === this.conditions.length
        : conditions.has(ad.condicao);
      return matchesTerm && matchesCategory && matchesCondition;
    });

    const sorted = filtered.slice();
    const priceOrder = this.priceOrder();
    if (priceOrder === "crescente") return sorted.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (priceOrder === "decrescente") return sorted.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    if (this.sortOrder() === "recentes") {
      return sorted.sort((a, b) => (a.publishedHoursAgo ?? Infinity) - (b.publishedHoursAgo ?? Infinity));
    }
    if (this.sortOrder() === "antigos") {
      return sorted.sort((a, b) => (b.publishedHoursAgo ?? -Infinity) - (a.publishedHoursAgo ?? -Infinity));
    }
    return sorted;
  });
  readonly totalPages = computed(() =>
    Math.ceil(this.filteredAds().length / TAMANHO_PAGINA_FEED),
  );
  readonly paginatedAds = computed(() => {
    const inicio = (this.currentPage() - 1) * TAMANHO_PAGINA_FEED;
    return this.filteredAds().slice(inicio, inicio + TAMANHO_PAGINA_FEED);
  });
  readonly pageNumbers = computed(() => {
    const quantidade = Math.max(1, this.totalPages());
    const inicio = Math.max(1, Math.min(this.currentPage() - 2, quantidade - 4));
    const fim = Math.min(quantidade, inicio + 4);
    return Array.from({ length: fim - inicio + 1 }, (_, indice) => inicio + indice);
  });

  formatBRL = formatBRL;
  initials = initials;

  ngOnInit(): void {
    this.carregarMaisAnuncios();
  }

  carregarMaisAnuncios(aoCarregar?: () => void): void {
    if (this.loadingAds() || !this.hasMoreAds()) return;

    this.loadingAds.set(true);
    this.feedError.set(null);
    this.anuncioApi.obterPaginaFeed(this.page).subscribe({
      next: (pagina) => {
        const novosAnuncios = pagina.result.map(anuncioParaFeed);
        this.ads.update((atuais) => {
          const idsExistentes = new Set(atuais.map((anuncio) => anuncio.id));
          return [...atuais, ...novosAnuncios.filter((anuncio) => !idsExistentes.has(anuncio.id))];
        });
        this.hasMoreAds.set(pagina.result.length === TAMANHO_PAGINA_FEED);
        this.page += 1;
        this.loadingAds.set(false);
        aoCarregar?.();
      },
      error: (error: unknown) => {
        console.error("Não foi possível carregar os anúncios do feed.", error);
        this.feedError.set("Não foi possível carregar os anúncios. Tente novamente.");
        this.loadingAds.set(false);
      },
    });
  }

  irParaPagina(pagina: number): void {
    if (!Number.isInteger(pagina) || pagina < 1 || this.loadingAds()) return;
    if (pagina <= this.totalPages()) {
      this.currentPage.set(pagina);
      return;
    }
    if (pagina !== this.totalPages() + 1 || !this.hasMoreAds()) return;
    this.carregarMaisAnuncios(() => {
      if (pagina <= this.totalPages()) this.currentPage.set(pagina);
    });
  }

  atualizarBusca(termo: string): void {
    this.searchTerm.set(termo);
    this.currentPage.set(1);
  }

  atualizarOrdenacao(ordem: AdSortOrder): void {
    this.sortOrder.set(ordem);
    this.currentPage.set(1);
  }

  atualizarOrdenacaoPreco(ordem: PriceSortOrder): void {
    this.priceOrder.set(ordem);
    this.currentPage.set(1);
  }

  toggleCategory(category: AdCategory, checked: boolean): void {
    this.selectedCategories.update((selected) => {
      const updated = new Set(selected);
      checked ? updated.add(category) : updated.delete(category);
      return updated;
    });
    this.currentPage.set(1);
  }

  updateCategory(category: AdCategory, event: Event): void {
    this.toggleCategory(category, (event.target as HTMLInputElement).checked);
  }

  toggleCondition(condition: AdCondition, checked: boolean): void {
    this.selectedConditions.update((selected) => {
      const updated = new Set(selected);
      checked ? updated.add(condition) : updated.delete(condition);
      return updated;
    });
    this.currentPage.set(1);
  }

  updateCondition(condition: AdCondition, event: Event): void {
    this.toggleCondition(condition, (event.target as HTMLInputElement).checked);
  }

  isCategorySelected(category: AdCategory): boolean {
    return this.selectedCategories().has(category);
  }

  isConditionSelected(condition: AdCondition): boolean {
    return this.selectedConditions().has(condition);
  }

  isDarkTheme(): boolean {
    return this.temaEscuro();
  }

  toggleTheme(): void {
    this.tema.alternar();
  }

  /** Botão "Sair": encerra a sessão e volta para o login. */
  sair(): void {
    this.auth.logout();
    void this.router.navigateByUrl("/login");
  }
}
