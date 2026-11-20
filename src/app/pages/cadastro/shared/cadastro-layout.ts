import { Component, EventEmitter, Input, Output, signal, inject } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { RouterLink } from "@angular/router";
import { TemaService } from "../../../tema.service";

interface Etapa {
  numero: number;
  rotulo: string;
}

@Component({
  selector: "app-cadastro-layout",
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: "./cadastro-layout.html",
  styleUrl: "./cadastro-layout.css",
  host: { "[class.escuro]": "escuro()" },
})
export class CadastroLayout {
  @Input({ required: true }) titulo!: string;
  @Input() voltar = "/feed";
  /** 0 = sem stepper (tela do anúncio); 1 = Lote; 2 = Itens; 3 = Componentes. */
  @Input() etapa = 0;
  /** Quando true, cada etapa vira um botão que emite `irPara` (atalho dentro da mesma página). */
  @Input() navegavel = false;
  @Output() readonly irPara = new EventEmitter<number>();

  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly escuro = this.tema.escuro;

  readonly etapas: Etapa[] = [
    { numero: 1, rotulo: "Cadastro de Lote" },
    { numero: 2, rotulo: "Cadastro de Itens" },
    { numero: 3, rotulo: "Cadastro de Componentes" },
  ];

  feita(numero: number): boolean {
    return numero < this.etapa;
  }

  alternarTema(): void {
    this.tema.alternar();
  }
}
