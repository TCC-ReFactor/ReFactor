import { Component, EventEmitter, Input, Output, signal } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { RouterLink } from "@angular/router";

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
  /**
   * Opcional: quais etapas já estão completas (índice 0 = Lote...). Quando informado,
   * o ✓ segue esta lista em vez de "todas antes da etapa atual".
   */
  @Input() feitas: boolean[] | null = null;
  /** Quando true, cada etapa vira um botão que emite `irPara` (atalho dentro da mesma página). */
  @Input() navegavel = false;
  @Output() readonly irPara = new EventEmitter<number>();

  readonly escuro = signal(false);

  readonly etapas: Etapa[] = [
    { numero: 1, rotulo: "Cadastro de Lote" },
    { numero: 2, rotulo: "Cadastro de Itens" },
    { numero: 3, rotulo: "Cadastro de Componentes" },
  ];

  feita(numero: number): boolean {
    return this.feitas ? Boolean(this.feitas[numero - 1]) : numero < this.etapa;
  }

  alternarTema(): void {
    this.escuro.update((v) => !v);
  }
}
