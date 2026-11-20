import { isPlatformBrowser } from "@angular/common";
import { effect, inject, Injectable, PLATFORM_ID, signal } from "@angular/core";

const CHAVE = "refactor_tema";

/**
 * Tema claro/escuro do site inteiro. Trocar em qualquer página vale para todas,
 * e a escolha fica salva no navegador para as próximas visitas.
 * Também põe a classe "escuro" no <html>, para o fundo da página acompanhar.
 */
@Injectable({ providedIn: "root" })
export class TemaService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly escuro = signal(this.ler());

  constructor() {
    effect(() => {
      const escuro = this.escuro();
      if (!this.browser) return;
      document.documentElement.classList.toggle("escuro", escuro);
      try {
        localStorage.setItem(CHAVE, escuro ? "escuro" : "claro");
      } catch {
        /* armazenamento indisponível: o tema só não fica salvo */
      }
    });
  }

  alternar(): void {
    this.escuro.update((v) => !v);
  }

  private ler(): boolean {
    if (!this.browser) return false;
    try {
      return localStorage.getItem(CHAVE) === "escuro";
    } catch {
      return false;
    }
  }
}
