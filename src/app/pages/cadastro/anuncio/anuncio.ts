import { Component, inject } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router } from "@angular/router";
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

  readonly dados: AnuncioForm = { ...clonar(this.rascunho.anuncio()), fotos: this.rascunho.anuncio().fotos };

  sincronizar(): void {
    const { titulo, condicao, descricao, preco, fotos } = this.dados;
    this.rascunho.atualizar((a) => Object.assign(a, { titulo, condicao, descricao, preco, fotos }));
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
