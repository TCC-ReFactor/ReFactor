import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../../anuncio/anuncio-api.service";
import { AnuncioRascunhoService } from "../../../anuncio/anuncio-rascunho.service";
import {
  ComponenteForm,
  ItemForm,
  LoteForm,
  ProblemaLote,
  clonar,
  componenteValido,
  descreverComponente,
  descreverItem,
  etapasDoLote,
  itemValido,
  novoComponente,
  novoItem,
  problemasDoLote,
} from "../../../anuncio/anuncio.model";
import { ComponenteCampos } from "../../../anuncio/campos/componente-campos";
import { ItemCampos } from "../../../anuncio/campos/item-campos";
import { LoteCampos } from "../../../anuncio/campos/lote-campos";
import { CadastroLayout } from "../shared/cadastro-layout";

/**
 * Cadastro do lote, dos itens e dos componentes numa única página.
 * O stepper da lateral (1 Lote, 2 Itens, 3 Componentes) mostra o que já está completo
 * e leva até a seção correspondente.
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
  readonly itemValido = itemValido;
  readonly componenteValido = componenteValido;

  readonly semAnuncio = !this.rascunho.anuncio().titulo.trim();

  /** Cópia de trabalho; cada mudança é gravada no rascunho. */
  readonly lote: LoteForm = clonar(this.rascunho.anuncio().lote);

  /** Muda a cada edição para recalcular o stepper. */
  private readonly revisao = signal(0);
  readonly feitas = computed(() => {
    this.revisao();
    return etapasDoLote(this.lote);
  });
  readonly etapaAtual = computed(() => {
    // primeira etapa incompleta; com tudo completo (4) nenhuma fica "ativa" e as três ganham ✓
    const i = this.feitas().indexOf(false);
    return i === -1 ? 4 : i + 1;
  });

  readonly problemas = signal<ProblemaLote[]>([]);
  readonly erro = signal("");
  readonly salvando = signal(false);

  private readonly abertos = new Set<object>();
  private readonly ids = new WeakMap<object, number>();
  private proximoId = 0;

  constructor() {
    if (!this.lote.itens.length) {
      this.adicionarItem(false);
    } else {
      this.abertos.add(this.lote.itens[0]);
    }
  }

  // ---------- estado ----------

  mudou(): void {
    this.rascunho.atualizar((a) => (a.lote = clonar(this.lote)));
    this.revisao.update((v) => v + 1);
    if (this.problemas().length) this.problemas.set(problemasDoLote(this.lote));
  }

  chave(obj: object): string {
    let id = this.ids.get(obj);
    if (id === undefined) {
      id = this.proximoId++;
      this.ids.set(obj, id);
    }
    return String(id);
  }

  aberto(obj: object): boolean {
    return this.abertos.has(obj);
  }

  alternar(obj: object): void {
    if (this.abertos.has(obj)) this.abertos.delete(obj);
    else this.abertos.add(obj);
  }

  itemCompleto(item: ItemForm): boolean {
    return itemValido(item) && item.componentes.length > 0 && item.componentes.every(componenteValido);
  }

  // ---------- itens e componentes ----------

  adicionarItem(rolar = true): void {
    const item = novoItem();
    item.componentes.push(novoComponente());
    this.lote.itens.push(item);
    this.abertos.add(item);
    this.abertos.add(item.componentes[0]);
    this.mudou();
    if (rolar) this.rolar(`item-${this.chave(item)}`);
  }

  removerItem(item: ItemForm): void {
    const qtd = item.componentes.length;
    const extra = qtd ? ` e seus ${qtd} componente(s)` : "";
    if (!confirm(`Remover "${descreverItem(item)}"${extra}?`)) return;
    this.lote.itens = this.lote.itens.filter((i) => i !== item);
    this.mudou();
  }

  adicionarComponente(item: ItemForm): void {
    const componente = novoComponente();
    item.componentes.push(componente);
    this.abertos.add(item);
    this.abertos.add(componente);
    this.mudou();
    this.rolar(`componente-${this.chave(componente)}`);
  }

  removerComponente(item: ItemForm, componente: ComponenteForm): void {
    if (!confirm(`Remover "${descreverComponente(componente)}"?`)) return;
    item.componentes = item.componentes.filter((c) => c !== componente);
    this.mudou();
  }

  // ---------- navegação dentro da página ----------

  /** Clique no stepper: 1 = Lote, 2 = Itens, 3 = Componentes (do primeiro item pendente). */
  irParaEtapa(numero: number): void {
    if (numero === 1) return this.rolar("secao-lote");
    if (numero === 2) return this.rolar("secao-itens");
    const item =
      this.lote.itens.find((i) => !i.componentes.length || !i.componentes.every(componenteValido)) ??
      this.lote.itens[0];
    if (!item) return this.rolar("secao-itens");
    this.abertos.add(item);
    this.rolar(`componentes-${this.chave(item)}`);
  }

  irParaProblema(p: ProblemaLote): void {
    if (p.item) this.abertos.add(p.item);
    if (p.componente) this.abertos.add(p.componente);
    if (p.componente) this.rolar(`componente-${this.chave(p.componente)}`);
    else if (p.item) this.rolar(`item-${this.chave(p.item)}`);
    else this.rolar(p.parte === "lote" ? "secao-lote" : "secao-itens");
  }

  private rolar(id: string): void {
    // espera o Angular mostrar o item/componente recém-aberto antes de rolar até ele
    setTimeout(() => {
      const alvo = document.getElementById(id);
      alvo?.scrollIntoView({ behavior: "smooth", block: "start" });
      alvo?.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
    }, 50);
  }

  // ---------- salvar ----------

  salvar(form: NgForm): void {
    if (this.salvando()) return;

    const problemas = problemasDoLote(this.lote);
    this.problemas.set(problemas);
    if (problemas.length || form.invalid) {
      form.control.markAllAsTouched();
      if (problemas.length) this.irParaProblema(problemas[0]);
      return;
    }

    this.mudou();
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
}
