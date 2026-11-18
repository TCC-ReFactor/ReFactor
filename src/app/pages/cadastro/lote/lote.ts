import { Component, inject } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { LoteCampos } from "../../../anuncio/campos/lote-campos";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import { LoteForm, clonar } from "../../../anuncio/anuncio.model";
import { CadastroLayout } from "../shared/cadastro-layout";

@Component({
  selector: "app-lote",
  imports: [FormsModule, RouterLink, CadastroLayout, LoteCampos],
  templateUrl: "./lote.html",
  styleUrl: "../shared/cadastro-pagina.css",
})
export class Lote {
  private readonly router = inject(Router);
  private readonly rascunho = inject(AnuncioRascunhoService);

  readonly dados: LoteForm = clonar(this.rascunho.anuncio().lote);
  readonly semAnuncio = !this.rascunho.anuncio().titulo.trim();

  sincronizar(): void {
    const { titulo, condicao, observacoes } = this.dados;
    this.rascunho.atualizar((a) => Object.assign(a.lote, { titulo, condicao, observacoes }));
  }

  avancar(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    this.sincronizar();
    void this.router.navigateByUrl("/cadastro/item");
  }
}
