import { ChangeDetectorRef, Component, OnInit, inject } from "@angular/core";
import { CurrencyPipe } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { forkJoin } from "rxjs";
import { AccountService, UpdateProfileRequest, UserAd, UserProfile } from "../../auth/account.service";
import { AuthService } from "../../auth/auth.service";
import { TemaService } from "../../tema.service";

@Component({
  host: { "[class.escuro]": "tema.escuro()" },
  selector: "app-perfil",
  imports: [CurrencyPipe, FormsModule, RouterLink],
  templateUrl: "./perfil.html",
  styleUrl: "./perfil.css",
})
export class Perfil implements OnInit {
  /** Tema do site inteiro (claro/escuro). */
  protected readonly tema = inject(TemaService);
  profile: UserProfile | null = null;
  ads: UserAd[] = [];
  errorMessage = "";
  isLoading = true;
  foto: string | null = null;
  capa: string | null = null;
  imageError = "";

  /** Edição dos dados do perfil (nome, cargo, e-mail). */
  editando = false;
  salvando = false;
  erroEdicao = "";
  edicao: Required<UpdateProfileRequest> = { nome: "", cargo: "", email: "" };
  /** Mensagem curta depois de compartilhar/copiar o perfil. */
  avisoCompartilhar = "";
  private timerAviso: ReturnType<typeof setTimeout> | null = null;

  get iniciais(): string {
    const nome = this.profile?.nome || this.profile?.login || "";
    return nome
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0].toUpperCase())
      .join("");
  }

  constructor(
    private readonly accountService: AccountService,
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    const responsibleId = this.authService.getResponsibleId();
    if (responsibleId === null) {
      this.errorMessage = "Não foi possível identificar o responsável. Entre novamente na sua conta.";
      this.isLoading = false;
      return;
    }

    forkJoin({
      profile: this.accountService.getMyProfile(responsibleId),
      ads: this.accountService.getMyAds(responsibleId),
    }).subscribe({
      next: (result: { profile: UserProfile; ads: UserAd[] }) => {
        const { profile, ads } = result;
        this.profile = profile;
        this.ads = ads;
        this.isLoading = false;
        // O app roda sem zone.js: sem isto a tela só atualizaria no próximo clique/evento.
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao carregar perfil e anúncios:", error);
        this.errorMessage =
          "Não foi possível carregar seu perfil e seus anúncios.";
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  logout(): void {
    this.authService.logout();
    void this.router.navigateByUrl("/login");
  }

  // ---------- editar perfil ----------

  abrirEdicao(): void {
    if (!this.profile) return;
    this.edicao = {
      nome: this.profile.nome ?? "",
      cargo: this.profile.cargo ?? "",
      email: this.profile.email ?? "",
    };
    this.erroEdicao = "";
    this.editando = true;
  }

  cancelarEdicao(): void {
    this.editando = false;
    this.erroEdicao = "";
  }

  salvarEdicao(): void {
    const responsibleId = this.authService.getResponsibleId();
    if (this.salvando || !this.profile || responsibleId === null) return;

    const mudancas: UpdateProfileRequest = {
      nome: this.edicao.nome.trim(),
      cargo: this.edicao.cargo.trim(),
      email: this.edicao.email.trim(),
    };
    if (!mudancas.nome) {
      this.erroEdicao = "Informe o nome.";
      return;
    }
    if (mudancas.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mudancas.email)) {
      this.erroEdicao = "Informe um e-mail válido.";
      return;
    }

    this.salvando = true;
    this.erroEdicao = "";
    this.accountService.updateMyProfile(responsibleId, mudancas).subscribe({
      next: (salvo) => {
        this.profile = { ...this.profile!, ...salvo, login: this.profile!.login };
        this.salvando = false;
        this.editando = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao salvar perfil:", error);
        this.salvando = false;
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        this.erroEdicao =
          status === 404 || status === 405
            ? "A API ainda não permite salvar alterações do perfil. Seus dados não foram alterados."
            : "Não foi possível salvar o perfil. Tente novamente em instantes.";
        this.cdr.markForCheck();
      },
    });
  }

  // ---------- compartilhar perfil ----------

  /** Usa o compartilhamento do sistema (celular/Windows); sem ele, copia o texto do perfil. */
  async compartilhar(): Promise<void> {
    if (!this.profile) return;
    const nome = this.profile.nome || this.profile.login || "Meu perfil";
    const linhas = [
      `${nome} no ReFactor`,
      this.profile.cargo ? `Cargo: ${this.profile.cargo}` : "",
      this.profile.email ? `Contato: ${this.profile.email}` : "",
      `${this.ads.length} anúncio(s) publicado(s)`,
    ].filter(Boolean);
    const url = `${location.origin}/index`;
    const texto = linhas.join("\n");

    try {
      if (navigator.share) {
        await navigator.share({ title: `${nome} no ReFactor`, text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto}\n${url}`);
      this.mostrarAviso("Perfil copiado! É só colar onde quiser compartilhar.");
    } catch (erro) {
      // a pessoa fechou a janela de compartilhar: não é erro
      if (erro instanceof DOMException && erro.name === "AbortError") return;
      this.mostrarAviso("Não foi possível compartilhar o perfil neste navegador.");
    }
  }

  private mostrarAviso(texto: string): void {
    this.avisoCompartilhar = texto;
    this.cdr.markForCheck();
    if (this.timerAviso) clearTimeout(this.timerAviso);
    this.timerAviso = setTimeout(() => {
      this.avisoCompartilhar = "";
      this.cdr.markForCheck();
    }, 4000);
  }

  selecionarFoto(event: Event): void {
    this.lerImagem(event, (imagem) => {
      this.foto = imagem;
    });
  }

  selecionarCapa(event: Event): void {
    this.lerImagem(event, (imagem) => {
      this.capa = imagem;
    });
  }

  removerCapa(): void {
    this.capa = null;
  }

  private lerImagem(event: Event, aoCarregar: (imagem: string) => void): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      this.imageError = "Não foi possível selecionar a imagem.";
      return;
    }

    const [arquivo] = input.files ?? [];
    input.value = "";
    this.imageError = "";

    if (!arquivo) {
      return;
    }

    if (!arquivo.type.startsWith("image/")) {
      this.imageError = "Selecione um arquivo de imagem válido.";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        this.imageError = "Não foi possível carregar a imagem selecionada.";
        this.cdr.markForCheck();
        return;
      }

      aoCarregar(reader.result);
      this.cdr.markForCheck();
    };
    reader.onerror = () => {
      this.imageError = "Ocorreu um erro ao ler a imagem. Tente novamente.";
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(arquivo);
  }
}
