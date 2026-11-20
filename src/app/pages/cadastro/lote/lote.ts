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
  readonly totalComponentes = computed(() =>
    this.lote().itens.reduce((total, item) => total + item.componentes.length, 0),
  );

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
  /** Quando o "Voltar" do componente abre o item, o "Avançar" do item volta ao componente. */
  private voltarAoComponente = false;

  /** Muda a cada troca de formulário para recriar os campos (zera erros e valores). */
  readonly versao = signal(0);
  readonly erro = signal("");
  readonly salvando = signal(false);

  // ---------- stepper ----------

  /**
   * Etapa destacada no stepper (1 Lote, 2 Itens, 3 Componentes). As anteriores ficam verdes,
   * a atual em destaque e as seguintes apagadas — como nas páginas separadas de antes.
   * A tela de opções (depois de cadastrar um componente) ainda faz parte da etapa 3.
   */
  readonly etapa = computed(() => {
    const fase = this.fase();
    if (fase === "lote") return 1;
    if (fase === "item") return 2;
    return 3;
  });

  constructor() {
    // Sempre começa pela etapa 1 (Cadastro de Lote), com o que já foi digitado preenchido.
    this.fase.set("lote");
  }

  /** Vai para a etapa que falta depois do lote (item, componente ou as opções finais). */
  private retomar(): void {
    const lote = this.lote();
    if (!loteValido(lote)) return this.trocar(null, "lote");
    if (!lote.itens.length) return this.abrirItem(null);
    const semComponente = lote.itens.findIndex((i) => !i.componentes.length);
    if (semComponente !== -1) {
      this.itemAtual.set(semComponente);
      return this.abrirComponente(null);
    }
    this.itemAtual.set(lote.itens.length - 1);
    this.trocar(null, "escolha");
  }

  /**
   * Troca de etapa. Não usamos form.resetForm(): ele também apagaria os dados já digitados
   * (o "Voltar" precisa preservá-los). Cada etapa é um formulário novo, criado pelo @switch.
   */
  private trocar(_form: NgForm | null, fase: Fase): void {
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
    // Primeira vez no lote: item novo. Se já havia itens (voltou para o lote), segue de onde parou.
    if (!this.lote().itens.length) return this.abrirItem(null, form);
    this.retomar();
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

  /** Editando o lote a partir das opções finais (aí o "Voltar" do lote cancela e volta às opções). */
  get editandoLoteDasOpcoes(): boolean {
    return this.faseAntesDeEditarLote === "escolha";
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
      // edição: mantém os componentes
      this.rascunho.atualizar((a) => {
        a.lote.itens[indice] = { ...item, componentes: a.lote.itens[indice].componentes };
      });
      this.editandoItem.set(null);
      if (this.voltarAoComponente) {
        // veio do "Voltar" do componente: segue para o componente que estava sendo preenchido
        this.voltarAoComponente = false;
        return this.trocar(form, "componente");
      }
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

  /**
   * "Voltar" de cada etapa:
   * - item novo do primeiro ciclo → volta para o lote;
   * - componente novo de um item sem componentes → volta para o item (mantendo o que já foi digitado);
   * - em edição, ou vindo das opções finais → volta para as opções.
   */
  voltar(form: NgForm): void {
    const fase = this.fase();
    // item ainda no primeiro ciclo (mesmo que tenha vindo do "Voltar" do componente): volta para o lote
    if (fase === "item" && !this.podeCancelar) {
      return this.editarLote(form);
    }
    if (fase === "componente" && this.editandoComponente() === null && !this.podeCancelar) {
      this.voltarAoComponente = true;
      this.editandoItem.set(this.itemAtual());
      this.itemForm = clonar(this.lote().itens[this.itemAtual()]);
      return this.trocar(form, "item");
    }
    this.voltarAoComponente = false;
    this.cancelar(form);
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

  // ---------- rolagem ----------

  private rolar(id: string): void {
    setTimeout(() => {
      const alvo = document.getElementById(id);
      if (!alvo) return;
      alvo.scrollIntoView({ behavior: "smooth", block: "start" });
      alvo.querySelector<HTMLElement>("input, select, textarea")?.focus({ preventScroll: true });
    }, 60);
  }
}
