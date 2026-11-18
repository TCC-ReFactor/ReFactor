import { Component, Input, signal } from "@angular/core";
import { RouterLink } from "@angular/router";

interface Etapa {
  numero: number;
  rotulo: string;
}

@Component({
  selector: "app-cadastro-layout",
  imports: [RouterLink],
  templateUrl: "./cadastro-layout.html",
  styleUrl: "./cadastro-layout.css",
  host: { "[class.escuro]": "escuro()" },
})
export class CadastroLayout {
  @Input({ required: true }) titulo!: string;
  @Input() voltar = "/feed";
  /** 0 = sem stepper (tela do anúncio); 1 = Lote; 2 = Itens; 3 = Componentes. */
  @Input() etapa = 0;

  readonly escuro = signal(false);

  readonly etapas: Etapa[] = [
    { numero: 1, rotulo: "Cadastro de Lote" },
    { numero: 2, rotulo: "Cadastro de Itens" },
    { numero: 3, rotulo: "Cadastro de Componentes" },
  ];

  alternarTema(): void {
    this.escuro.update((v) => !v);
  }
}
