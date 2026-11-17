import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import {
  AccountService,
  UpdateAdRequest,
  UserAd,
} from "../../auth/account.service";

interface ConditionOption {
  value: string;
  label: string;
}

@Component({
  selector: "app-editar-anuncio",
  imports: [FormsModule, RouterLink],
  templateUrl: "./editar-anuncio.html",
  styleUrl: "./editar-anuncio.css",
})
export class EditarAnuncio implements OnInit {
  readonly tituloMax = 80;
  readonly descricaoMax = 1000;

  readonly baseConditions: ConditionOption[] = [
    { value: "novo", label: "Novo" },
    { value: "seminovo", label: "Seminovo" },
    { value: "usado", label: "Usado" },
    { value: "avarias", label: "Com avarias" },
  ];

  ad: UserAd | null = null;
  errorMessage = "";
  isLoading = true;
  isSaving = false;
  saved = false;

  private original: UpdateAdRequest | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly accountService: AccountService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  /** Inclui a condição atual do anúncio caso a API use um valor fora da lista padrão. */
  get conditionOptions(): ConditionOption[] {
    const atual = this.ad?.condition?.trim();
    if (!atual || this.baseConditions.some((c) => c.value === atual.toLowerCase())) {
      return this.baseConditions;
    }
    return [...this.baseConditions, { value: atual, label: atual }];
  }

  get conditionLabel(): string {
    const atual = this.ad?.condition?.trim().toLowerCase();
    return this.conditionOptions.find((c) => c.value.toLowerCase() === atual)?.label ?? "Não informada";
  }

  get precoFormatado(): string {
    const preco = this.ad ? this.snapshot(this.ad).price : undefined;
    return preco === undefined
      ? "Doação"
      : preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  get hasChanges(): boolean {
    if (!this.ad || !this.original) return false;
    const atual = this.snapshot(this.ad);
    return (
      atual.title !== this.original.title ||
      atual.description !== this.original.description ||
      atual.price !== this.original.price ||
      atual.condition !== this.original.condition
    );
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (!id) {
      this.errorMessage = "Anúncio inválido.";
      this.isLoading = false;
      return;
    }
    this.load(id);
  }

  load(id = this.route.snapshot.paramMap.get("id") ?? ""): void {
    this.isLoading = true;
    this.errorMessage = "";

    this.accountService.getMyAd(id).subscribe({
      next: (ad: UserAd) => {
        this.ad = this.normalizeCondition(ad);
        this.original = this.snapshot(this.ad);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao carregar anúncio para edição:", error);
        this.errorMessage =
          "Não foi possível carregar este anúncio. Verifique se ele pertence à sua conta.";
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  markChanged(): void {
    this.saved = false;
  }

  discard(form: NgForm): void {
    if (!this.ad || !this.original) return;
    this.ad = { ...this.ad, ...this.original };
    form.resetForm(this.original);
    this.errorMessage = "";
    this.saved = false;
  }

  cancel(): void {
    if (this.hasChanges && !confirm("Descartar as alterações não salvas?")) {
      return;
    }
    void this.router.navigateByUrl("/perfil");
  }

  save(form: NgForm): void {
    if (!this.ad || this.isSaving) {
      return;
    }

    if (form.invalid) {
      form.control.markAllAsTouched();
      this.errorMessage = "Revise os campos destacados antes de salvar.";
      return;
    }

    const changes = this.snapshot(this.ad);

    this.errorMessage = "";
    this.saved = false;
    this.isSaving = true;

    this.accountService.updateMyAd(String(this.ad.id), changes).subscribe({
      next: (ad: UserAd) => {
        this.ad = this.normalizeCondition(ad);
        this.original = this.snapshot(this.ad);
        form.resetForm(this.original);
        this.saved = true;
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao atualizar anúncio:", error);
        this.errorMessage =
          "Não foi possível salvar. Verifique se este anúncio pertence à sua conta.";
        this.isSaving = false;
        this.cdr.markForCheck();
      },
    });
  }

  private snapshot(ad: UserAd): UpdateAdRequest {
    const price =
      ad.price === undefined || ad.price === null || (ad.price as unknown) === ""
        ? undefined
        : Number(ad.price);
    return {
      title: (ad.title ?? "").trim(),
      description: (ad.description ?? "").trim(),
      price: Number.isFinite(price) ? price : undefined,
      condition: ad.condition ?? "",
    };
  }

  private normalizeCondition(ad: UserAd): UserAd {
    const valor = ad.condition?.trim() ?? "";
    const conhecida = this.baseConditions.find(
      (c) => c.value === valor.toLowerCase() || c.label.toLowerCase() === valor.toLowerCase(),
    );
    return { ...ad, condition: conhecida ? conhecida.value : valor };
  }
}
