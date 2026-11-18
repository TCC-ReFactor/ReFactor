import { Directive, EventEmitter, inject, Input, Output } from "@angular/core";
import { ControlContainer, NgForm, NgModel } from "@angular/forms";

/** Faz os campos de um componente filho entrarem no mesmo formulário (NgForm) da página. */
export const FORM_DA_PAGINA = [{ provide: ControlContainer, useExisting: NgForm }];

@Directive()
export abstract class CamposBase {
  /** Prefixo para deixar os nomes dos campos únicos quando há vários no mesmo formulário. */
  @Input() chave = "campo";
  @Output() readonly mudou = new EventEmitter<void>();

  private readonly form = inject(ControlContainer, { optional: true });

  id(nome: string): string {
    return `${this.chave}-${nome}`;
  }

  erro(controle: NgModel): boolean {
    const enviado = (this.form as NgForm | null)?.submitted ?? false;
    return Boolean(controle.invalid && (controle.touched || enviado));
  }
}
