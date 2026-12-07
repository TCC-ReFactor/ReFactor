import { ChangeDetectorRef, Component, OnInit, inject } from "@angular/core";
import { CurrencyPipe } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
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
  deleteAdError = "";
  deletingAdId: string | null = null;
  isLoading = true;
  isOwnProfile = false;
  foto: string | null = null;
  salvandoFoto = false;
  imageError = "";

  /** Edição dos dados do responsável. */
  editando = false;
  salvando = false;
  erroEdicao = "";
  edicao = {
    nome: "",
    inscricao_federal: "",
    cargo: "",
    login: "",
    email: "",
    senhaAtual: "",
    senha: "",
    confirmarSenha: "",
  };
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
    private readonly route: ActivatedRoute,
    private readonly accountService: AccountService,
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    const loggedInId = this.authService.getResponsibleId();
    const routeId = this.route.snapshot.paramMap.get("id");
    const profileId = routeId ?? loggedInId;
    if (profileId === null) {
      this.errorMessage = "Não foi possível identificar o responsável. Entre novamente na sua conta.";
      this.isLoading = false;
      return;
    }
    this.isOwnProfile = loggedInId !== null && String(profileId) === String(loggedInId);

    forkJoin({
      profile: this.accountService.getMyProfile(profileId),
      ads: this.accountService.getMyAds(profileId),
    }).subscribe({
      next: (result: { profile: UserProfile; ads: UserAd[] }) => {
        const { profile, ads } = result;
        this.profile = profile;
        this.foto = profile.organizationImage ?? null;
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

  excluirAnuncio(ad: UserAd): void {
    const responsibleId = this.authService.getResponsibleId();
    if (
      !this.isOwnProfile ||
      this.deletingAdId !== null ||
      !this.profile ||
      responsibleId === null ||
      String(this.profile.id) !== String(responsibleId)
    ) {
      return;
    }
    if (!confirm(`Excluir "${ad.title}"? Esta ação não pode ser desfeita.`)) return;

    this.deleteAdError = "";
    this.deletingAdId = String(ad.id);
    this.accountService.deleteMyAd(ad.id, responsibleId).subscribe({
      next: () => {
        this.ads = this.ads.filter((item) => String(item.id) !== String(ad.id));
        this.deletingAdId = null;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao excluir anúncio:", error);
        this.deleteAdError = "Não foi possível excluir o anúncio. Tente novamente.";
        this.deletingAdId = null;
        this.cdr.markForCheck();
      },
    });
  }

  estaExcluindo(ad: UserAd): boolean {
    return this.deletingAdId === String(ad.id);
  }

  // ---------- editar perfil ----------

  abrirEdicao(): void {
    if (!this.profile || !this.isOwnProfile) return;
    this.edicao = {
      nome: this.profile.nome ?? "",
      inscricao_federal: this.profile.inscricao_federal ?? "",
      cargo: this.profile.cargo ?? "",
      login: this.profile.login ?? "",
      email: this.profile.email ?? "",
      senhaAtual: "",
      senha: "",
      confirmarSenha: "",
    };
    this.erroEdicao = "";
    this.editando = true;
  }

  cancelarEdicao(): void {
    this.editando = false;
    this.erroEdicao = "";
    this.edicao.senhaAtual = "";
    this.edicao.senha = "";
    this.edicao.confirmarSenha = "";
  }

  salvarEdicao(): void {
    const responsibleId = this.authService.getResponsibleId();
    if (this.salvando || !this.profile || !this.isOwnProfile || responsibleId === null) return;

    const mudancas: UpdateProfileRequest = {
      nome: this.edicao.nome.trim(),
      inscricao_federal: this.edicao.inscricao_federal.replace(/\D/g, ""),
      cargo: this.edicao.cargo.trim(),
      login: this.edicao.login.trim(),
      email: this.edicao.email.trim(),
    };
    if (this.edicao.senhaAtual || this.edicao.senha || this.edicao.confirmarSenha) {
      if (!this.edicao.senhaAtual) {
        this.erroEdicao = "Informe sua senha atual para alterar a senha.";
        return;
      }
      if (!this.edicao.senha || !this.edicao.confirmarSenha) {
        this.erroEdicao = "Informe e confirme a nova senha.";
        return;
      }
      if (this.edicao.senha !== this.edicao.confirmarSenha) {
        this.erroEdicao = "A confirmação da senha não confere.";
        return;
      }
      mudancas.senha_atual = this.edicao.senhaAtual;
      mudancas.senha = this.edicao.senha;
    }
    if (!mudancas.nome || !mudancas.cargo || !mudancas.login) {
      this.erroEdicao = "Preencha nome, cargo e login.";
      return;
    }
    if (mudancas.inscricao_federal?.length !== 11) {
      this.erroEdicao = "Informe o CPF com 11 dígitos.";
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
        this.profile = { ...this.profile!, ...salvo, login: mudancas.login };
        this.authService.updateLogin(mudancas.login ?? "");
        this.edicao.senhaAtual = "";
        this.edicao.senha = "";
        this.edicao.confirmarSenha = "";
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
      this.isOwnProfile && this.profile.email ? `Contato: ${this.profile.email}` : "",
      `${this.ads.length} anúncio(s) publicado(s)`,
    ].filter(Boolean);
    const url = this.isOwnProfile
      ? `${location.origin}/perfil`
      : `${location.origin}/perfil/${encodeURIComponent(String(this.profile.id))}`;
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

    const responsibleId = this.authService.getResponsibleId();
    if (
      this.salvandoFoto ||
      !this.isOwnProfile ||
      !this.profile ||
      responsibleId === null ||
      String(this.profile.id) !== String(responsibleId)
    ) {
      this.imageError = "Não foi possível identificar o responsável pela imagem.";
      this.cdr.markForCheck();
      return;
    }

    this.imageError = "";
    this.salvandoFoto = true;
    this.accountService.updateOrganizationImage(responsibleId, arquivo).subscribe({
      next: (result) => {
        this.foto = result.imagem;
        this.salvandoFoto = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Erro ao atualizar imagem da organização:", error);
        this.imageError = "Não foi possível atualizar a foto. Tente novamente.";
        this.salvandoFoto = false;
        this.cdr.markForCheck();
      },
    });
  }
}
