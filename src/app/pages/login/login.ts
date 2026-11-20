import { ChangeDetectorRef, Component, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AuthService } from "../../auth/auth.service";

@Component({
  selector: "app-login",
  imports: [FormsModule, RouterLink],
  templateUrl: "./login.html",
  styleUrl: "./login.css",
  host: { "[class.escuro]": "escuro()" },
})
export class Login {
  login = "";
  senha = "";
  errorMessage = "";
  isSubmitting = false;
  readonly escuro = signal(false);
  readonly ajudaSenha = signal(false);

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  alternarTema(): void {
    this.escuro.update((v) => !v);
  }

  submitLogin(): void {
    if (this.isSubmitting) {
      return;
    }

    this.errorMessage = "";
    this.isSubmitting = true;

    this.authService.login(this.login, this.senha).subscribe({
      next: () => {
        const returnUrl = this.router.parseUrl(
          this.router.url,
        ).queryParams["returnUrl"];
        const destination =
          typeof returnUrl === "string" && returnUrl.startsWith("/")
            ? returnUrl
            : "/perfil";

        void this.router.navigateByUrl(destination);
      },
      error: (error: unknown) => {
        console.error("Erro ao realizar login:", error);
        this.errorMessage =
          error instanceof Error && error.message.startsWith("A API autenticou, mas")
            ? error.message
            : "Não foi possível realizar o login. Verifique o login e a senha e tente novamente.";
        this.isSubmitting = false;
        // O app roda sem zone.js: sem isto a mensagem não aparecia e o botão ficava em "Entrando..."
        this.cdr.markForCheck();
      },
    });
  }
}
