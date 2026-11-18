import { Component, inject, OnInit, signal } from "@angular/core";
import { FormsModule, NgForm } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AnuncioApiService } from "../../anuncio/anuncio-api.service";
import {
  AnuncioForm,
  CONDICOES,
  ComponenteForm,
  ItemForm,
  clonar,
  componenteValido,
  descreverComponente,
  descreverItem,
  itemValido,
  novoComponente,
  novoItem,
  rotulo,
} from "../../anuncio/anuncio.model";
import { AnuncioCampos } from "../../anuncio/campos/anuncio-campos";
import { ComponenteCampos } from "../../anuncio/campos/componente-campos";
import { ItemCampos } from "../../anuncio/campos/item-campos";
import { LoteCampos } from "../../anuncio/campos/lote-campos";

type Aba = "anuncio" | "lote" | "itens";

interface Problema {
  texto: string;
  aba: Aba;
  item?: ItemForm;
  componente?: ComponenteForm;
}

@Component({
  selector: "app-editar-anuncio",
  imports: [FormsModule, RouterLink, AnuncioCampos, LoteCampos, ItemCampos, ComponenteCampos],
  templateUrl: "./editar-anuncio.html",
  styleUrl: "./editar-anuncio.css",
})
export class EditarAnuncio implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(AnuncioApiService);

  readonly descreverItem = descreverItem;
  readonly descreverComponente = descreverComponente;

  ad: AnuncioForm | null = null;
  private original = "";

  readonly aba = signal<Aba>("anuncio");
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly salvo = signal(false);
  readonly erroCarregar = signal("");
  readonly erroSalvar = signal("");
  readonly problemas = signal<Problema[]>([]);
  /** Muda para recriar todo o formulário (ao carregar, salvar ou desfazer). */
  readonly versao = signal(0);

  /** Itens e componentes expandidos (os outros aparecem só como resumo). */
  private readonly abertos = new Set<object>();
  private readonly ids = new WeakMap<object, number>();
  private proximoId = 0;

  ngOnInit(): void {
    this.carregar();
  }

  get id(): string {
    return this.route.snapshot.paramMap.get("id") ?? "";
  }

  carregar(): void {
    if (!this.id) {
      this.erroCarregar.set("Anúncio inválido.");
      this.carregando.set(false);
      return;
    }
    this.carregando.set(true);
    this.erroCarregar.set("");
    this.api.obter(this.id).subscribe({
      next: (ad) => {
        this.definir(ad);
        // Começa com o primeiro item aberto para mostrar que dá para editá-lo.
        const primeiro = this.ad?.lote.itens[0];
        if (primeiro) this.abertos.add(primeiro);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        console.error("Erro ao carregar anúncio para edição:", e);
        this.erroCarregar.set(
          "Não foi possível carregar este anúncio. Verifique se ele pertence à sua conta.",
        );
        this.carregando.set(false);
      },
    });
  }

  private definir(ad: AnuncioForm): void {
    this.ad = clonar(ad);
    this.original = JSON.stringify(ad);
    this.abertos.clear();
    this.versao.update((v) => v + 1);
  }

  // ---------- estado ----------

  get temAlteracoes(): boolean {
    return Boolean(this.ad) && JSON.stringify(this.ad) !== this.original;
  }

  get totalComponentes(): number {
    return this.ad?.lote.itens.reduce((t, i) => t + i.componentes.length, 0) ?? 0;
  }

  get precoFormatado(): string {
    const preco = this.ad?.preco;
    return preco === null || preco === undefined || (preco as unknown) === ""
      ? "Doação"
      : Number(preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  get condicao(): string {
    return rotulo(CONDICOES, this.ad?.condicao) || "Não informada";
  }

  /** Identificador estável de cada item/componente (para nomes de campos e ids no HTML). */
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

  mudou(): void {
    this.salvo.set(false);
    // Atualiza a lista de pendências enquanto a pessoa corrige.
    if (this.problemas().length) this.problemas.set(this.validar());
  }

  // ---------- itens e componentes ----------

  adicionarItem(): void {
    if (!this.ad) return;
    const item = novoItem();
    item.componentes.push(novoComponente());
    this.ad.lote.itens.push(item);
    this.abertos.add(item);
    this.abertos.add(item.componentes[0]);
    this.mudou();
  }

  removerItem(item: ItemForm): void {
    if (!this.ad) return;
    const qtd = item.componentes.length;
    const extra = qtd ? ` e seus ${qtd} componente(s)` : "";
    if (!confirm(`Remover "${descreverItem(item)}"${extra}?`)) return;
    this.ad.lote.itens = this.ad.lote.itens.filter((i) => i !== item);
    this.mudou();
  }

  adicionarComponente(item: ItemForm): void {
    const componente = novoComponente();
    item.componentes.push(componente);
    this.abertos.add(item);
    this.abertos.add(componente);
    this.mudou();
  }

  removerComponente(item: ItemForm, componente: ComponenteForm): void {
    if (!confirm(`Remover "${descreverComponente(componente)}"?`)) return;
    item.componentes = item.componentes.filter((c) => c !== componente);
    this.mudou();
  }

  itemCompleto(item: ItemForm): boolean {
    return itemValido(item) && item.componentes.length > 0 && item.componentes.every(componenteValido);
  }

  // ---------- validação ----------

  private validar(): Problema[] {
    const ad = this.ad;
    if (!ad) return [];
    const p: Problema[] = [];

    if (ad.titulo.trim().length < 3) p.push({ texto: "Título do anúncio", aba: "anuncio" });
    if (!ad.condicao) p.push({ texto: "Condição do anúncio", aba: "anuncio" });
    if (ad.descricao.trim().length < 10) p.push({ texto: "Descrição do anúncio", aba: "anuncio" });

    if (ad.lote.titulo.trim().length < 3) p.push({ texto: "Título do lote", aba: "lote" });
    if (!ad.lote.condicao) p.push({ texto: "Condição do lote", aba: "lote" });

    if (!ad.lote.itens.length) p.push({ texto: "O lote precisa de pelo menos um item", aba: "itens" });

    ad.lote.itens.forEach((item, i) => {
      const nome = `Item ${i + 1}`;
      if (!itemValido(item)) p.push({ texto: `${nome}: campos obrigatórios`, aba: "itens", item });
      if (!item.componentes.length) {
        p.push({ texto: `${nome}: precisa de pelo menos um componente`, aba: "itens", item });
      }
      item.componentes.forEach((c, j) => {
        if (!componenteValido(c)) {
          p.push({
            texto: `${nome}, componente ${j + 1}: campos obrigatórios`,
            aba: "itens",
            item,
            componente: c,
          });
        }
      });
    });
    return p;
  }

  irPara(problema: Problema): void {
    this.aba.set(problema.aba);
    if (problema.item) this.abertos.add(problema.item);
    if (problema.componente) this.abertos.add(problema.componente);
  }

  // ---------- ações ----------

  salvar(form: NgForm): void {
    if (!this.ad || this.salvando()) return;

    const problemas = this.validar();
    this.problemas.set(problemas);
    if (problemas.length || form.invalid) {
      form.control.markAllAsTouched();
      if (problemas.length) this.irPara(problemas[0]);
      return;
    }

    this.erroSalvar.set("");
    this.salvo.set(false);
    this.salvando.set(true);
    this.api.atualizar(this.id, this.ad).subscribe({
      next: (ad) => {
        form.resetForm();
        this.definir(ad);
        this.salvando.set(false);
        this.salvo.set(true);
      },
      error: (e: unknown) => {
        console.error("Erro ao atualizar anúncio:", e);
        this.erroSalvar.set("Não foi possível salvar. Verifique se este anúncio pertence à sua conta.");
        this.salvando.set(false);
      },
    });
  }

  desfazer(form: NgForm): void {
    if (!this.original) return;
    form.resetForm();
    this.definir(JSON.parse(this.original) as AnuncioForm);
    this.problemas.set([]);
    this.erroSalvar.set("");
    this.salvo.set(false);
  }

  cancelar(): void {
    if (this.temAlteracoes && !confirm("Descartar as alterações não salvas?")) return;
    void this.router.navigateByUrl("/perfil");
  }
}
