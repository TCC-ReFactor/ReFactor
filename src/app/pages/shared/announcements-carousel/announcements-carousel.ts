import { afterNextRender, Component, DestroyRef, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnuncioApiService } from '../../../anuncio/anuncio-api.service';
import { anuncioParaFeed } from '../../feed/ads-data';
import { TemaService } from '../../../tema.service';

interface Publicacao {
  id: string;
  titulo: string;
  autor: string;
  foto?: string;
}

@Component({
  selector: 'app-announcements-carousel',
  imports: [RouterLink],
  templateUrl: './announcements-carousel.html',
  styleUrl: './announcements-carousel.css',
  host: { '[class.escuro]': 'escuro()' },
})
export class AnnouncementsCarousel {
  @ViewChild('trilho') private trilho?: ElementRef<HTMLUListElement>;

  private readonly anuncioApi = inject(AnuncioApiService);
  private readonly tema = inject(TemaService);
  readonly escuro = this.tema.escuro;
  readonly publicacoes = signal<Publicacao[]>([]);

  get slides(): { post: Publicacao; copia: boolean }[] {
    return [0, 1, 2].flatMap((copia) =>
      this.publicacoes().map((post) => ({ post, copia: copia !== 1 })),
    );
  }

  private readonly velocidade = 45;
  private quadro = 0;
  private ultimoQuadro = 0;
  private posicao = 0;
  private esperarAte = 0;
  private fimDaRolagem: ReturnType<typeof setTimeout> | null = null;
  private pausado = false;

  constructor() {
    afterNextRender(() => {
      this.carregarPublicacoes();
      this.iniciarAutomatico();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.quadro) cancelAnimationFrame(this.quadro);
      if (this.fimDaRolagem) clearTimeout(this.fimDaRolagem);
    });
  }

  private carregarPublicacoes(): void {
    this.anuncioApi.obterAnunciosCarrossel().subscribe({
      next: (anuncios) => {
        this.publicacoes.set(
          anuncios.map((anuncio) => {
            const ad = anuncioParaFeed(anuncio);
            return {
              id: ad.id,
              titulo: ad.title,
              autor: ad.op,
              foto: ad.photo,
            };
          }),
        );
        setTimeout(() => this.irPara(0, false), 0);
      },
      error: (error: unknown) => {
        console.error('Não foi possível carregar as publicações do carrossel.', error);
        this.publicacoes.set([]);
      },
    });
  }

  aoFocar(evento: FocusEvent): void {
    this.pausado = (evento.target as Element | null)?.matches(':focus-visible') ?? false;
  }

  pausar(valor: boolean): void {
    this.pausado = valor;
  }

  rolar(direcao: 1 | -1): void {
    const trilho = this.trilho?.nativeElement;
    if (!trilho) return;
    this.esperarAte = performance.now() + 700;
    this.normalizar();
    if (typeof trilho.scrollBy === 'function') {
      trilho.scrollBy({ left: direcao * this.passo(), behavior: 'smooth' });
    } else {
      trilho.scrollLeft += direcao * this.passo();
    }
  }

  irPara(indice: number, animar = true): void {
    const trilho = this.trilho?.nativeElement;
    const card = trilho?.querySelectorAll<HTMLElement>('.post-card')[this.publicacoes().length + indice];
    if (!trilho || !card) return;
    const esquerda = card.offsetLeft - trilho.offsetLeft - (trilho.clientWidth - card.offsetWidth) / 2;
    if (animar) this.esperarAte = performance.now() + 900;
    if (typeof trilho.scrollTo === 'function') {
      trilho.scrollTo({ left: esquerda, behavior: animar ? 'smooth' : 'instant' });
    } else {
      trilho.scrollLeft = esquerda;
    }
    this.posicao = trilho.scrollLeft;
  }

  aoRolar(): void {
    const trilho = this.trilho?.nativeElement;
    if (!trilho) return;

    if (this.fimDaRolagem) clearTimeout(this.fimDaRolagem);
    this.fimDaRolagem = setTimeout(() => this.normalizar(), 150);
  }

  private iniciarAutomatico(): void {
    const quadro = (agora: number) => {
      this.quadro = requestAnimationFrame(quadro);
      const tempo = this.ultimoQuadro ? Math.min(agora - this.ultimoQuadro, 100) : 0;
      this.ultimoQuadro = agora;
      const trilho = this.trilho?.nativeElement;
      if (!trilho) return;
      if (this.pausado || agora < this.esperarAte) {
        this.posicao = trilho.scrollLeft;
        return;
      }
      if (Math.abs(trilho.scrollLeft - this.posicao) > 2) this.posicao = trilho.scrollLeft;
      this.posicao += (this.velocidade * tempo) / 1000;
      const larguraCopia = this.passo() * this.publicacoes().length;
      if (larguraCopia && this.posicao > larguraCopia * 1.5) this.posicao -= larguraCopia;
      if (typeof trilho.scrollTo === 'function') {
        trilho.scrollTo({ left: this.posicao, behavior: 'instant' });
      } else {
        trilho.scrollLeft = this.posicao;
      }
    };
    this.quadro = requestAnimationFrame(quadro);
  }

  private passo(): number {
    const trilho = this.trilho?.nativeElement;
    const card = trilho?.querySelector<HTMLElement>('.post-card');
    if (!trilho || !card) return 0;
    return card.offsetWidth + parseFloat(getComputedStyle(trilho).columnGap || '0');
  }

  private normalizar(): void {
    const trilho = this.trilho?.nativeElement;
    if (!trilho) return;
    const larguraCopia = this.passo() * this.publicacoes().length;
    if (!larguraCopia) return;
    if (trilho.scrollLeft < larguraCopia * 0.5) {
      if (typeof trilho.scrollTo === 'function') {
        trilho.scrollTo({ left: trilho.scrollLeft + larguraCopia, behavior: 'instant' });
      } else {
        trilho.scrollLeft += larguraCopia;
      }
    } else if (trilho.scrollLeft > larguraCopia * 1.5) {
      if (typeof trilho.scrollTo === 'function') {
        trilho.scrollTo({ left: trilho.scrollLeft - larguraCopia, behavior: 'instant' });
      } else {
        trilho.scrollLeft -= larguraCopia;
      }
    }
    this.posicao = trilho.scrollLeft;
  }
}
