import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { ItemCampos } from "../../../anuncio/campos/item-campos";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import { ItemForm, clonar, descreverItem, novoItem } from "../../../anuncio/anuncio.model";
import { CadastroLayout } from "../shared/cadastro-layout";

@Component({
  selector: "app-item",
  imports: [FormsModule, RouterLink, CadastroLayout, ItemCampos],
  templateUrl: "./item.html",
  styleUrl: "../shared/cadastro-pagina.css",
})
export class Item {
  private readonly router = inject(Router);
  private readonly rascunho = inject(AnuncioRascunhoService);

  readonly itens = computed(() => this.rascunho.anuncio().lote.itens);
  readonly semLote = !this.rascunho.anuncio().lote.titulo.trim();
  readonly descrever = descreverItem;

  /** Item que está no formulário agora (novo ou em edição). */
  atual: ItemForm = novoItem();
  /** Índice do item em edição; null = adicionando um novo. */
  readonly editando = signal<number | null>(null);
  /** Muda a cada troca de item para recriar os campos do formulário. */
  readonly versao = signal(0);
  readonly erro = signal("");

  /**
   * Sem itens, o formulário já começa aberto para o primeiro.
   * Com itens, mostramos a lista e o formulário abre ao clicar em adicionar/editar.
   */
  readonly formularioAberto = signal(this.itens().length === 0);

  private preenchido(): boolean {
    const i = this.atual;
    return Boolean(i.tipo || i.marca.trim() || i.modelo.trim() || i.numeroSerie.trim() || i.observacoes.trim());
  }

  /** Salva o item do formulário na lista. Retorna false se houver erro. */
  private salvarAtual(form: NgForm): boolean {
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.erro.set("Preencha os campos obrigatórios do item.");
      return false;
    }
    const item = clonar(this.atual);
    const indice = this.editando();
    this.rascunho.atualizar((a) => {
      if (indice === null) {
        a.lote.itens.push(item);
      } else {
        // mantém os componentes já cadastrados para este item
        a.lote.itens[indice] = { ...item, componentes: a.lote.itens[indice].componentes };
      }
    });
    this.erro.set("");
    return true;
  }

  private abrir(form: NgForm, item: ItemForm, indice: number | null): void {
    form.resetForm();
    this.atual = item;
    this.editando.set(indice);
    this.versao.update((v) => v + 1);
    this.formularioAberto.set(true);
  }

  salvarEAdicionar(form: NgForm): void {
    if (this.salvarAtual(form)) {
      this.abrir(form, novoItem(), null);
    }
  }

  novo(form: NgForm): void {
    this.abrir(form, novoItem(), null);
  }

  editar(form: NgForm, indice: number): void {
    this.abrir(form, clonar(this.itens()[indice]), indice);
  }

  cancelarEdicao(form: NgForm): void {
    form.resetForm();
    this.atual = novoItem();
    this.editando.set(null);
    this.versao.update((v) => v + 1);
    this.formularioAberto.set(this.itens().length === 0);
    this.erro.set("");
  }

  remover(form: NgForm, indice: number): void {
    const item = this.itens()[indice];
    const qtd = item.componentes.length;
    const aviso = qtd ? ` e seus ${qtd} componente(s)` : "";
    if (!confirm(`Remover "${descreverItem(item)}"${aviso}?`)) return;

    this.rascunho.atualizar((a) => a.lote.itens.splice(indice, 1));
    const editando = this.editando();
    if (editando === indice) {
      this.cancelarEdicao(form);
    } else if (editando !== null && editando > indice) {
      this.editando.set(editando - 1);
    }
    if (this.itens().length === 0) this.formularioAberto.set(true);
  }

  avancar(form: NgForm): void {
    if (this.formularioAberto() && (this.preenchido() || this.itens().length === 0)) {
      if (!this.salvarAtual(form)) return;
    }
    if (this.itens().length === 0) {
      this.erro.set("Adicione pelo menos um item ao lote.");
      return;
    }
    void this.router.navigateByUrl("/cadastro/componente");
  }
}
