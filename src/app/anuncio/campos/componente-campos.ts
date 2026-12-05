import { Component, Input } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { CONDICOES, ComponenteForm, TIPOS_COMPONENTE } from "../anuncio.model";
import { CamposBase, FORM_DA_PAGINA } from "./campos-base";

@Component({
  selector: "app-componente-campos",
  imports: [FormsModule],
  viewProviders: FORM_DA_PAGINA,
  styleUrl: "./campos.css",
  template: `
    <div class="campos">
      <div class="linha">
        <div class="campo" [class.campo--erro]="erro(tipo)">
          <label class="campo__rotulo" [for]="id('tipo')">Tipo do Componente
            @if (obrigatorios) { <span class="obrigatorio">*</span> }
          </label>
          <select class="campo__input" [id]="id('tipo')" [name]="id('tipo')" #tipo="ngModel"
            [(ngModel)]="dados.tipo" (ngModelChange)="mudou.emit()" [required]="obrigatorios">
            <option value="">Selecione o tipo</option>
            @for (o of tipos; track o.value) {
              <option [value]="o.value">{{ o.label }}</option>
            }
          </select>
          @if (erro(tipo)) {
            <span class="campo__erro">Selecione o tipo.</span>
          }
        </div>

        <div class="campo" [class.campo--erro]="erro(marca)">
          <label class="campo__rotulo" [for]="id('marca')">Marca
            @if (obrigatorios) { <span class="obrigatorio">*</span> }
          </label>
          <input class="campo__input" [id]="id('marca')" [name]="id('marca')" #marca="ngModel"
            [(ngModel)]="dados.marca" (ngModelChange)="mudou.emit()" [required]="obrigatorios" maxlength="60"
            placeholder="Ex: Kingston" />
          @if (erro(marca)) {
            <span class="campo__erro">Informe a marca.</span>
          }
        </div>

        <div class="campo" [class.campo--erro]="erro(modelo)">
          <label class="campo__rotulo" [for]="id('modelo')">Modelo
            @if (obrigatorios) { <span class="obrigatorio">*</span> }
          </label>
          <input class="campo__input" [id]="id('modelo')" [name]="id('modelo')" #modelo="ngModel"
            [(ngModel)]="dados.modelo" (ngModelChange)="mudou.emit()" [required]="obrigatorios" maxlength="60"
            placeholder="Ex: DDR4 8GB" />
          @if (erro(modelo)) {
            <span class="campo__erro">Informe o modelo.</span>
          }
        </div>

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

        <div class="campo" [class.campo--erro]="erro(quantidade)">
          <label class="campo__rotulo" [for]="id('quantidade')">Quantidade
            @if (obrigatorios) { <span class="obrigatorio">*</span> }
          </label>
          <input class="campo__input" [id]="id('quantidade')" [name]="id('quantidade')" type="number"
            inputmode="numeric" min="1" max="10000" step="1" #quantidade="ngModel"
            [(ngModel)]="dados.quantidade" (ngModelChange)="mudou.emit()" [required]="obrigatorios" />
          @if (erro(quantidade)) {
            <span class="campo__erro">Informe uma quantidade de 1 a 10000.</span>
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
export class ComponenteCampos extends CamposBase {
  @Input({ required: true }) dados!: ComponenteForm;
  @Input() obrigatorios = true;
  readonly tipos = TIPOS_COMPONENTE;
  readonly condicoes = CONDICOES;
}
