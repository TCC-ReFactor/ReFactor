import { Component, inject } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { AnuncioCampos } from "../../../anuncio/campos/anuncio-campos";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import { AnuncioForm, clonar } from "../../../anuncio/anuncio.model";
import { CadastroLayout } from "../shared/cadastro-layout";

@Component({
  selector: "app-anuncio",
  imports: [FormsModule, CadastroLayout, AnuncioCampos],
  templateUrl: "./anuncio.html",
  styleUrl: "../shared/cadastro-pagina.css",
})
export class Anuncio {
  private readonly router = inject(Router);
  private readonly rascunho = inject(AnuncioRascunhoService);

  readonly dados: AnuncioForm;

  constructor() {
    // Botão "Anunciar" (?novo=1): começa um anúncio do zero, sem sobras de uma tentativa anterior
    if (inject(ActivatedRoute).snapshot.queryParamMap.has("novo")) {
      this.rascunho.limpar();
      void this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
    this.dados = {
      ...clonar(this.rascunho.anuncio()),
      fotos: this.rascunho.anuncio().fotos,
      arquivosFotos: this.rascunho.anuncio().arquivosFotos,
    };
  }

  sincronizar(): void {
    const { titulo, condicao, descricao, preco, fotos, arquivosFotos } = this.dados;
    this.rascunho.atualizar((a) =>
      Object.assign(a, { titulo, condicao, descricao, preco, fotos, arquivosFotos }),
    );
  }

  avancar(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    this.sincronizar();
    void this.router.navigateByUrl("/cadastro/lote");
  }
}
