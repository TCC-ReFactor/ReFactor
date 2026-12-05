import { Component, Input } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { CONDICOES, LoteForm } from "../anuncio.model";
import { CamposBase, FORM_DA_PAGINA } from "./campos-base";

@Component({
  selector: "app-lote-campos",
  imports: [FormsModule],
  viewProviders: FORM_DA_PAGINA,
  styleUrl: "./campos.css",
  template: `
    <div class="campos">
      <div class="campo" [class.campo--erro]="erro(titulo)">
        <label class="campo__rotulo" [for]="id('titulo')">Título do Lote
          @if (obrigatorios) { <span class="obrigatorio">*</span> }
        </label>
        <input class="campo__input" [id]="id('titulo')" [name]="id('titulo')" #titulo="ngModel"
          [(ngModel)]="dados.titulo" (ngModelChange)="mudou.emit()" [required]="obrigatorios" minlength="3" maxlength="80"
          placeholder="Ex: Lote 001 - Equipamentos TI" />
        @if (erro(titulo)) {
          <span class="campo__erro">Informe um título para o lote.</span>
        }
      </div>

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
            <span class="campo__erro">Selecione a condição do lote.</span>
          }
        </div>
      </div>

      <div class="campo">
        <label class="campo__rotulo" [for]="id('observacoes')">Observações</label>
        <textarea class="campo__input" [id]="id('observacoes')" [name]="id('observacoes')"
          [(ngModel)]="dados.observacoes" (ngModelChange)="mudou.emit()" maxlength="500"
          placeholder="Detalhes adicionais"></textarea>
      </div>
    </div>
  `,
})
export class LoteCampos extends CamposBase {
  @Input({ required: true }) dados!: LoteForm;
  @Input() obrigatorios = true;
  readonly condicoes = CONDICOES;
}
