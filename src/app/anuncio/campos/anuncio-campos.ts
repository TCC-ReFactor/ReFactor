import { ChangeDetectorRef, Component, inject, Input } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AnuncioForm, CONDICOES } from "../anuncio.model";
import { CamposBase, FORM_DA_PAGINA } from "./campos-base";

const MAX_FOTOS = 3;
const MAX_BYTES = 3 * 1024 * 1024;

@Component({
  selector: "app-anuncio-campos",
  imports: [FormsModule],
  viewProviders: FORM_DA_PAGINA,
  styleUrl: "./campos.css",
  template: `
    <div class="campos">
      <div class="campo" [class.campo--erro]="erro(titulo)">
        <label class="campo__rotulo" [for]="id('titulo')">Título do Anúncio
          @if (obrigatorios) { <span class="obrigatorio">*</span> }
        </label>
        <input class="campo__input" [id]="id('titulo')" [name]="id('titulo')" #titulo="ngModel"
          [(ngModel)]="dados.titulo" (ngModelChange)="mudou.emit()" [required]="obrigatorios" minlength="3" maxlength="80"
          placeholder="Ex: Notebooks Lenovo" />
        @if (erro(titulo)) {
          <span class="campo__erro">Informe um título com pelo menos 3 caracteres.</span>
        }
      </div>

      @if (comFotos) {
        <div class="campo">
          <span class="campo__rotulo">Fotos</span>
          <div class="fotos">
            <label class="fotos__caixa" title="Adicionar uma foto">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" stroke-width="1.6" />
                <path d="m4 16 4.5-4.5 3.5 3.5 2.5-2.5L20 18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
                <circle cx="15.5" cy="8.5" r="1.4" stroke="currentColor" stroke-width="1.4" />
              </svg>
              <span class="sr-only">Adicionar uma foto</span>
              <input type="file" accept="image/*" (change)="adicionarFotos($event)" />
            </label>
            <label class="fotos__caixa" title="Adicionar várias fotos">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="7" y="3" width="14" height="14" rx="2" stroke="currentColor" stroke-width="1.6" />
                <path d="M17 21H5a2 2 0 0 1-2-2V7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                <path d="m7 13 3.5-3.5 3 3 2-2L21 15" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
              </svg>
              <span class="sr-only">Adicionar várias fotos</span>
              <input type="file" accept="image/*" multiple (change)="adicionarFotos($event)" />
            </label>
            @for (foto of dados.fotos; track $index) {
              <div class="fotos__miniatura">
                <img [src]="foto" [alt]="'Foto ' + ($index + 1)" />
                @if (dados.arquivosFotos[$index]) {
                  <button class="fotos__remover" type="button" (click)="removerFoto($index)"
                    [attr.aria-label]="'Remover foto ' + ($index + 1)">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                    </svg>
                  </button>
                }
              </div>
            }
          </div>
          <div class="campo__ajuda">
            @if (erroFoto) {
              <span class="campo__erro">{{ erroFoto }}</span>
            } @else {
              <span>Até {{ maxFotos }} imagens de até 3 MB.</span>
            }
            <span>{{ dados.fotos.length }}/{{ maxFotos }}</span>
          </div>
        </div>
      }

      <div class="linha">
        <div class="campo" [class.campo--erro]="erro(condicao)">
          <label class="campo__rotulo" [for]="id('condicao')">Condição
            @if (obrigatorios) { <span class="obrigatorio">*</span> }
          </label>
          <select class="campo__input" [id]="id('condicao')" [name]="id('condicao')" #condicao="ngModel"
            [(ngModel)]="dados.condicao" (ngModelChange)="mudou.emit()" [required]="obrigatorios">
            <option value="">Selecione</option>
            @for (o of condicoes; track o.value) {
              <option [value]="o.value">{{ o.label }}</option>
            }
          </select>
          @if (erro(condicao)) {
            <span class="campo__erro">Selecione a condição.</span>
          }
        </div>

        <div class="campo" [class.campo--erro]="erro(preco)">
          <label class="campo__rotulo" [for]="id('preco')">Preço</label>
          <div class="campo__prefixo">
            <span aria-hidden="true">R$</span>
            <input [id]="id('preco')" [name]="id('preco')" type="number" inputmode="decimal" min="0" step="0.01"
              #preco="ngModel" [(ngModel)]="dados.preco" (ngModelChange)="mudou.emit()" placeholder="0,00" />
          </div>
          <span class="campo__ajuda"><span>Deixe em branco para doação.</span></span>
        </div>
      </div>

      <div class="campo" [class.campo--erro]="erro(descricao)">
        <label class="campo__rotulo" [for]="id('descricao')">Descrição do Produto
          @if (obrigatorios) { <span class="obrigatorio">*</span> }
        </label>
        <textarea class="campo__input" [id]="id('descricao')" [name]="id('descricao')" #descricao="ngModel"
          [(ngModel)]="dados.descricao" (ngModelChange)="mudou.emit()" [required]="obrigatorios" minlength="10" maxlength="1000"
          placeholder="Descreva o estado, especificações e o que acompanha o produto."></textarea>
        <div class="campo__ajuda">
          @if (erro(descricao)) {
            <span class="campo__erro">A descrição precisa ter pelo menos 10 caracteres.</span>
          } @else {
            <span></span>
          }
          <span>{{ dados.descricao.length }}/1000</span>
        </div>
      </div>
    </div>
  `,
})
export class AnuncioCampos extends CamposBase {
  @Input({ required: true }) dados!: AnuncioForm;
  @Input() comFotos = true;
  @Input() obrigatorios = true;

  readonly condicoes = CONDICOES;
  readonly maxFotos = MAX_FOTOS;
  erroFoto = "";
  private readonly cdr = inject(ChangeDetectorRef);

  adicionarFotos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivos = Array.from(input.files ?? []);
    input.value = "";
    this.erroFoto = "";

    const espaco = MAX_FOTOS - this.dados.fotos.length;
    if (espaco <= 0) {
      this.erroFoto = `Limite de ${MAX_FOTOS} fotos atingido.`;
      return;
    }

    for (const arquivo of arquivos.slice(0, espaco)) {
      if (!arquivo.type.startsWith("image/")) {
        this.erroFoto = "Selecione apenas arquivos de imagem.";
        continue;
      }
      if (arquivo.size > MAX_BYTES) {
        this.erroFoto = `"${arquivo.name}" passa de 3 MB.`;
        continue;
      }
      const leitor = new FileReader();
      leitor.onload = () => {
        if (typeof leitor.result === "string") {
          this.dados.fotos = [...this.dados.fotos, leitor.result];
          this.dados.arquivosFotos = [...this.dados.arquivosFotos, arquivo];
          this.mudou.emit();
          this.cdr.markForCheck();
        }
      };
      leitor.readAsDataURL(arquivo);
    }
    if (arquivos.length > espaco) {
      this.erroFoto = `Só cabem mais ${espaco} foto(s).`;
    }
  }

  removerFoto(indice: number): void {
    this.dados.fotos = this.dados.fotos.filter((_, i) => i !== indice);
    this.dados.arquivosFotos = this.dados.arquivosFotos.filter((_, i) => i !== indice);
    this.mudou.emit();
  }
}
