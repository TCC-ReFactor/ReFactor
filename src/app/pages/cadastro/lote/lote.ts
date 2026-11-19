import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../../anuncio/anuncio-api.service";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import {
  CONDICOES,
  ComponenteForm,
  ItemForm,
  LoteForm,
  clonar,
  componenteValido,
  descreverComponente,
  descreverItem,
  itemValido,
  loteValido,
  novoComponente,
  novoItem,
  problemasDoLote,
  rotulo,
} from "../../../anuncio/anuncio.model";
import { ComponenteCampos } from "../../../anuncio/campos/componente-campos";
import { ItemCampos } from "../../../anuncio/campos/item-campos";
import { LoteCampos } from "../../../anuncio/campos/lote-campos";
import { CadastroLayout } from "../shared/cadastro-layout";

/**
 * Em que ponto do cadastro guiado a pessoa está:
 * lote → item → componente → escolha (adicionar outro componente, outro item, ou concluir).
 */
type Fase = "lote" | "item" | "componente" | "escolha";

/**
 * Cadastro guiado do lote, numa única página:
 * 1. "Cadastrar lote"  → abre o formulário do item
 * 2. "Cadastrar item"  → abre o formulário do componente desse item
 * 3. "Cadastrar componente" → mostra as opções: outro componente, outro item ou concluir.
 * O que já foi cadastrado fica logo acima, como resumo, com editar e remover.
 */
@Component({
  selector: "app-lote",
  imports: [FormsModule, RouterLink, CadastroLayout, LoteCampos, ItemCampos, ComponenteCampos],
  templateUrl: "./lote.html",
  styleUrls: ["../shared/cadastro-pagina.css", "./lote.css"],
})
export class Lote {
  private readonly router = inject(Router);
  private readonly rascunho = inject(AnuncioRascunhoService);
  private readonly api = inject(AnuncioApiService);

  readonly descreverItem = descreverItem;
  readonly descreverComponente = descreverComponente;
  readonly condicaoLote = () => rotulo(CONDICOES, this.lote().condicao);

  readonly semAnuncio = !this.rascunho.anuncio().titulo.trim();

  /** O lote salvo no rascunho (já cadastrado). */
  readonly lote = computed(() => this.rascunho.anuncio().lote);

  readonly fase = signal<Fase>("lote");
  /** Item ao qual os componentes estão sendo adicionados. */
  readonly itemAtual = signal(0);

  /** Formulários em edição (cópias; só vão para o rascunho ao clicar em "Cadastrar"/"Salvar"). */
  loteForm: LoteForm = clonar(this.lote());
  itemForm: ItemForm = novoItem();
  componenteForm: ComponenteForm = novoComponente();

  /** Índice do item/componente que está sendo editado (null = cadastrando um novo). */
  readonly editandoItem = signal<number | null>(null);
  readonly editandoComponente = signal<number | null>(null);
  /** Ao editar o lote depois de cadastrado, volta para esta fase. */
  private faseAntesDeEditarLote: Fase | null = null;

  /** Muda a cada troca de formulário para recriar os campos (zera erros e valores). */
  readonly versao = signal(0);
  readonly erro = signal("");
  readonly salvando = signal(false);

  // ---------- stepper ----------

  readonly etapa = computed(() => {
    const fase = this.fase();
    if (fase === "lote") return 1;
    if (fase === "item") return 2;
    if (fase === "componente") return 3;
    return 4; // escolha: tudo cadastrado, as três etapas com ✓
  });

  readonly feitas = computed(() => {
    const lote = this.lote();
    const temItem = lote.itens.length > 0;
    const todosComComponente = temItem && lote.itens.every((i) => i.componentes.length > 0);
    return [loteValido(lote) && this.fase() !== "lote", temItem, todosComComponente];
  });

  constructor() {
    this.retomar();
  }

  /** Ao abrir (ou recarregar) a página, continua de onde parou. */
  private retomar(): void {
    const lote = this.lote();
    if (!loteValido(lote)) return this.fase.set("lote");
    if (!lote.itens.length) return this.abrirItem(null);
    const semComponente = lote.itens.findIndex((i) => !i.componentes.length);
    if (semComponente !== -1) {
      this.itemAtual.set(semComponente);
      return this.abrirComponente(null);
    }
    this.itemAtual.set(lote.itens.length - 1);
    this.fase.set("escolha");
  }

  private trocar(form: NgForm | null, fase: Fase): void {
    form?.resetForm();
    this.erro.set("");
    this.versao.update((v) => v + 1);
    this.fase.set(fase);
    this.rolar(`etapa-${fase}`);
  }

  private invalido(form: NgForm): boolean {
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.erro.set("Preencha os campos obrigatórios marcados.");
      return true;
    }
    return false;
  }

  // ---------- 1. lote ----------

  cadastrarLote(form: NgForm): void {
    if (this.invalido(form) || !loteValido(this.loteForm)) return;
    const { titulo, condicao, observacoes } = this.loteForm;
    this.rascunho.atualizar((a) => Object.assign(a.lote, { titulo, condicao, observacoes }));

    const voltarPara = this.faseAntesDeEditarLote;
    this.faseAntesDeEditarLote = null;
    if (voltarPara) {
      this.versao.update((v) => v + 1);
      this.fase.set(voltarPara);
      this.erro.set("");
      return;
    }
    this.abrirItem(null, form);
  }

  editarLote(form: NgForm | null): void {
    this.faseAntesDeEditarLote = this.fase();
    this.loteForm = clonar(this.lote());
    this.trocar(form, "lote");
  }

  cancelarEdicaoLote(form: NgForm): void {
    const voltar = this.faseAntesDeEditarLote ?? "escolha";
    this.faseAntesDeEditarLote = null;
    this.trocar(form, voltar);
  }

  get editandoLote(): boolean {
    return this.faseAntesDeEditarLote !== null;
  }

  // ---------- 2. item ----------

  abrirItem(indice: number | null, form: NgForm | null = null): void {
    this.editandoItem.set(indice);
    this.itemForm = indice === null ? novoItem() : clonar(this.lote().itens[indice]);
    this.trocar(form, "item");
  }

  cadastrarItem(form: NgForm): void {
    if (this.invalido(form) || !itemValido(this.itemForm)) return;
    const item = clonar(this.itemForm);
    const indice = this.editandoItem();

    if (indice !== null) {
      // edição: mantém os componentes e volta para as opções
      this.rascunho.atualizar((a) => {
        a.lote.itens[indice] = { ...item, componentes: a.lote.itens[indice].componentes };
      });
      this.editandoItem.set(null);
      return this.trocar(form, "escolha");
    }

    this.rascunho.atualizar((a) => a.lote.itens.push({ ...item, componentes: [] }));
    this.itemAtual.set(this.lote().itens.length - 1);
    this.abrirComponente(null, form);
  }

  removerItem(indice: number): void {
    const item = this.lote().itens[indice];
    const qtd = item.componentes.length;
    const extra = qtd ? ` e seus ${qtd} componente(s)` : "";
    if (!confirm(`Remover "${descreverItem(item)}"${extra}?`)) return;
    this.rascunho.atualizar((a) => a.lote.itens.splice(indice, 1));
    this.itemAtual.set(Math.max(0, Math.min(this.itemAtual(), this.lote().itens.length - 1)));
    this.versao.update((v) => v + 1);
    this.retomarSeNecessario();
  }

  // ---------- 3. componente ----------

  abrirComponente(indice: number | null, form: NgForm | null = null, item = this.itemAtual()): void {
    this.itemAtual.set(item);
    this.editandoComponente.set(indice);
    this.componenteForm =
      indice === null ? novoComponente() : clonar(this.lote().itens[item].componentes[indice]);
    this.trocar(form, "componente");
  }

  cadastrarComponente(form: NgForm): void {
    if (this.invalido(form) || !componenteValido(this.componenteForm)) return;
    const componente = clonar(this.componenteForm);
    const item = this.itemAtual();
    const indice = this.editandoComponente();
    this.rascunho.atualizar((a) => {
      const lista = a.lote.itens[item].componentes;
      if (indice === null) lista.push(componente);
      else lista[indice] = componente;
    });
    this.editandoComponente.set(null);
    this.trocar(form, "escolha");
  }

  removerComponente(item: number, indice: number): void {
    const c = this.lote().itens[item].componentes[indice];
    if (!confirm(`Remover "${descreverComponente(c)}"?`)) return;
    this.rascunho.atualizar((a) => a.lote.itens[item].componentes.splice(indice, 1));
    this.versao.update((v) => v + 1);
    this.retomarSeNecessario();
  }

  /** Cancela o formulário aberto e volta para as opções (quando já há algo cadastrado). */
  cancelar(form: NgForm): void {
    this.editandoItem.set(null);
    this.editandoComponente.set(null);
    this.trocar(form, "escolha");
    this.retomarSeNecessario();
  }

  get podeCancelar(): boolean {
    const lote = this.lote();
    return lote.itens.length > 0 && lote.itens.every((i) => i.componentes.length > 0);
  }

  /** Depois de remover algo, se faltar item ou componente, volta para a etapa que falta. */
  private retomarSeNecessario(): void {
    if (this.fase() === "escolha" && !this.podeCancelar) this.retomar();
  }

  // ---------- escolha ----------

  adicionarOutroComponente(): void {
    this.abrirComponente(null, null, this.itemAtual());
  }

  adicionarOutroItem(): void {
    this.abrirItem(null);
  }

  concluir(): void {
    if (this.salvando()) return;
    const problemas = problemasDoLote(this.lote());
    if (problemas.length) {
      this.erro.set(`Antes de concluir: ${problemas[0].texto.toLowerCase()}.`);
      return;
    }
    const anuncio = this.rascunho.anuncio();
    if (!anuncio.titulo.trim() || !anuncio.descricao.trim() || !anuncio.condicao) {
      this.erro.set("Faltam dados do anúncio. Volte para a tela anterior para completar.");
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

  // ---------- stepper e rolagem ----------

  irParaEtapa(numero: number): void {
    this.rolar(numero === 1 ? "resumo-lote" : numero === 2 ? "resumo-itens" : "etapa-" + this.fase());
  }

  private rolar(id: string): void {
    setTimeout(() => {
      const alvo = document.getElementById(id);
      if (!alvo) return;
      alvo.scrollIntoView({ behavior: "smooth", block: "start" });
      alvo.querySelector<HTMLElement>("input, select, textarea")?.focus({ preventScroll: true });
    }, 60);
  }
}
