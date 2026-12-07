import { isPlatformBrowser } from "@angular/common";
import { inject, Injectable, PLATFORM_ID, signal } from "@angular/core";
import { AnuncioForm, clonar, novoAnuncio } from "./anuncio.model";

const CHAVE = "refactor_rascunho_anuncio";

/**
 * Guarda o anúncio que está sendo criado enquanto a pessoa passa pelas etapas
 * (Anúncio → Lote → Itens → Componentes). Fica salvo no sessionStorage para
 * sobreviver a um recarregamento da página (as fotos não são salvas por causa do tamanho).
 */
@Injectable({ providedIn: "root" })
export class AnuncioRascunhoService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly anuncio = signal<AnuncioForm>(this.carregar());

  atualizar(mudanca: (a: AnuncioForm) => void): void {
    const copia = clonar(this.anuncio());
    copia.fotos = this.anuncio().fotos;
    copia.arquivosFotos = this.anuncio().arquivosFotos;
    mudanca(copia);
    this.anuncio.set(copia);
    this.salvar();
  }

  limpar(): void {
    this.anuncio.set(novoAnuncio());
    if (this.browser) {
      try {
        sessionStorage.removeItem(CHAVE);
      } catch {
        /* armazenamento indisponível */
      }
    }
  }

  private carregar(): AnuncioForm {
    if (!this.browser) return novoAnuncio();
    try {
      const salvo = sessionStorage.getItem(CHAVE);
      if (!salvo) return novoAnuncio();
      const dados = JSON.parse(salvo) as Partial<AnuncioForm>;
      const base = novoAnuncio();
      return {
        ...base,
        ...dados,
        fotos: [],
        arquivosFotos: [],
        lote: { ...base.lote, ...(dados.lote ?? {}), itens: dados.lote?.itens ?? [] },
      };
    } catch {
      return novoAnuncio();
    }
  }

  private salvar(): void {
    if (!this.browser) return;
    try {
      sessionStorage.setItem(
        CHAVE,
        JSON.stringify({ ...this.anuncio(), fotos: [], arquivosFotos: [] }),
      );
    } catch {
      /* armazenamento indisponível ou cheio */
    }
  }
}
