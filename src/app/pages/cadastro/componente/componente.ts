import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../../anuncio/anuncio-api.service";
import { ComponenteCampos } from "../../../anuncio/campos/componente-campos";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import {
  ComponenteForm,
  clonar,
  componenteValido,
  descreverComponente,
  descreverItem,
  novoComponente,
} from "../../../anuncio/anuncio.model";
import { CadastroLayout } from "../shared/cadastro-layout";

@Component({
  selector: "app-componente",
  imports: [FormsModule, RouterLink, CadastroLayout, ComponenteCampos],
  templateUrl: "./componente.html",
  styleUrl: "../shared/cadastro-pagina.css",
})
export class Componente {
  private readonly router = inject(Router);
  private readonly rascunho = inject(AnuncioRascunhoService);
  private readonly api = inject(AnuncioApiService);

  readonly itens = computed(() => this.rascunho.anuncio().lote.itens);
  readonly descreverItem = descreverItem;
  readonly descreverComponente = descreverComponente;

  /** Item cujos componentes estão sendo cadastrados. */
  readonly itemAtual = signal(0);
  readonly componentes = computed(() => this.itens()[this.itemAtual()]?.componentes ?? []);

  atual: ComponenteForm = novoComponente();
  readonly editando = signal<number | null>(null);
  readonly versao = signal(0);
  readonly formularioAberto = signal(this.componentes().length === 0);
  readonly erro = signal("");
  readonly salvando = signal(false);

  private preenchido(): boolean {
    const c = this.atual;
    return Boolean(c.tipo || c.marca.trim() || c.modelo.trim() || c.condicao || c.observacoes.trim());
  }

  private salvarAtual(form: NgForm): boolean {
    if (form.invalid || !componenteValido(this.atual)) {
      form.control.markAllAsTouched();
      this.erro.set("Preencha os campos obrigatórios do componente.");
      return false;
    }
    const componente = clonar(this.atual);
    const item = this.itemAtual();
    const indice = this.editando();
    this.rascunho.atualizar((a) => {
      const lista = a.lote.itens[item].componentes;
      if (indice === null) lista.push(componente);
      else lista[indice] = componente;
    });
    this.erro.set("");
    return true;
  }

  private abrir(form: NgForm, componente: ComponenteForm, indice: number | null): void {
    form.resetForm();
    this.atual = componente;
    this.editando.set(indice);
    this.versao.update((v) => v + 1);
    this.formularioAberto.set(true);
  }

  private fechar(form: NgForm): void {
    form.resetForm();
    this.atual = novoComponente();
    this.editando.set(null);
    this.versao.update((v) => v + 1);
    this.formularioAberto.set(this.componentes().length === 0);
  }

  /** Antes de sair do formulário atual, salva o que foi digitado (se houver). */
  private guardarAtual(form: NgForm): boolean {
    if (!this.formularioAberto() || !this.preenchido()) return true;
    return this.salvarAtual(form);
  }

  selecionarItem(form: NgForm, indice: number): void {
    if (indice === this.itemAtual()) return;
    if (!this.guardarAtual(form)) return;
    this.itemAtual.set(indice);
    this.erro.set("");
    this.fechar(form);
  }

  salvarEAdicionar(form: NgForm): void {
    if (this.salvarAtual(form)) this.abrir(form, novoComponente(), null);
  }

  novo(form: NgForm): void {
    this.abrir(form, novoComponente(), null);
  }

  editar(form: NgForm, indice: number): void {
    this.abrir(form, clonar(this.componentes()[indice]), indice);
  }

  cancelarEdicao(form: NgForm): void {
    this.erro.set("");
    this.fechar(form);
  }

  remover(form: NgForm, indice: number): void {
    const componente = this.componentes()[indice];
    if (!confirm(`Remover "${descreverComponente(componente)}"?`)) return;
    const item = this.itemAtual();
    this.rascunho.atualizar((a) => a.lote.itens[item].componentes.splice(indice, 1));
    const editando = this.editando();
    if (editando === indice) this.fechar(form);
    else if (editando !== null && editando > indice) this.editando.set(editando - 1);
    if (this.componentes().length === 0) this.formularioAberto.set(true);
  }

  salvar(form: NgForm): void {
    if (this.salvando()) return;
    if (!this.guardarAtual(form)) return;

    const pendente = this.itens().findIndex((i) => i.componentes.length === 0);
    if (pendente !== -1) {
      if (pendente !== this.itemAtual()) {
        this.itemAtual.set(pendente);
        this.fechar(form);
      }
      this.erro.set(`Adicione pelo menos um componente em "${descreverItem(this.itens()[pendente])}".`);
      return;
    }

    const anuncio = this.rascunho.anuncio();
    if (!anuncio.titulo.trim() || !anuncio.lote.titulo.trim()) {
      this.erro.set("Faltam dados do anúncio ou do lote. Volte às etapas anteriores para completar.");
      return;
    }

    this.erro.set("");
    this.salvando.set(true);
    this.api.criar(anuncio).subscribe({
      next: () => {
        this.salvando.set(false);
        this.rascunho.limpar();
        void this.router.navigate(["/perfil"], { queryParams: { anuncio: "criado" } });
      },
      error: (e: unknown) => {
        console.error("Erro ao criar anúncio:", e);
        this.salvando.set(false);
        this.erro.set("Não foi possível salvar o anúncio. Tente novamente em instantes.");
      },
    });
  }
}
