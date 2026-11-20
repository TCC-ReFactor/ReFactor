import { Component, ElementRef, signal, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Publicacao {
  titulo: string;
  autor: string;
  foto: string;
}

@Component({
  selector: 'app-index',
  imports: [RouterLink],
  templateUrl: './index.html',
  styleUrls: ['./index.css'],
  host: { '[class.escuro]': 'escuro()' },
})
export class Index {
  @ViewChild('trilho') private trilho?: ElementRef<HTMLUListElement>;

  readonly escuro = signal(false);
  /** Card mais próximo do centro do carrossel (ponto destacado). */
  readonly ativo = signal(0);

  readonly publicacoes: Publicacao[] = [
    { titulo: 'Notebook Lenovo', autor: 'Rafael S.', foto: '/img/feed/notebook.png' },
    { titulo: 'Computador ThinkCentre', autor: 'Larissa M.', foto: '/img/feed/desktop.png' },
    { titulo: 'Notebook Positivo', autor: 'Gabriel T.', foto: '/img/feed/notebook.png' },
    { titulo: 'Computador Positivo', autor: 'Camila A.', foto: '/img/feed/desktop.png' },
    { titulo: 'Monitor LG UltraWide', autor: 'Rafael S.', foto: '/img/feed/monitor.png' },
  ];

  alternarTema(): void {
    this.escuro.update((v) => !v);
  }

  /** Setas: anda um card para o lado. */
  rolar(direcao: 1 | -1): void {
    const trilho = this.trilho?.nativeElement;
    const card = trilho?.querySelector<HTMLElement>('.post-card');
    if (!trilho || !card) return;
    const passo = card.offsetWidth + parseFloat(getComputedStyle(trilho).columnGap || '0');
    trilho.scrollBy({ left: direcao * passo, behavior: 'smooth' });
  }

  /** Pontos: vai direto para um card. */
  irPara(indice: number): void {
    const trilho = this.trilho?.nativeElement;
    const card = trilho?.querySelectorAll<HTMLElement>('.post-card')[indice];
    if (!trilho || !card) return;
    trilho.scrollTo({ left: card.offsetLeft - trilho.offsetLeft, behavior: 'smooth' });
    this.ativo.set(indice);
  }

  /** Ao rolar, destaca o ponto do card que está mais ao centro. */
  aoRolar(): void {
    const trilho = this.trilho?.nativeElement;
    if (!trilho) return;
    const centro = trilho.scrollLeft + trilho.clientWidth / 2;
    let melhor = 0;
    let menorDistancia = Infinity;
    trilho.querySelectorAll<HTMLElement>('.post-card').forEach((card, i) => {
      const meio = card.offsetLeft - trilho.offsetLeft + card.offsetWidth / 2;
      const distancia = Math.abs(meio - centro);
      if (distancia < menorDistancia) {
        menorDistancia = distancia;
        melhor = i;
      }
    });
    this.ativo.set(melhor);
  }
}
