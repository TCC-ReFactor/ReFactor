import { afterNextRender, Component, DestroyRef, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { TemaService } from '../../tema.service';
import { AnuncioApiService } from '../../anuncio/anuncio-api.service';
import { anuncioParaFeed } from '../feed/ads-data';

interface Publicacao {
  id: string;
  titulo: string;
  autor: string;
  foto?: string;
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

  private readonly auth = inject(AuthService);

  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly escuro = this.tema.escuro;
  /** Com sessão salva, o botão do topo leva aos anúncios em vez do login. */
  readonly logado = signal(false);
  /** Publicação mais próxima do centro do carrossel (ponto destacado). */
  readonly ativo = signal(0);
  private readonly anuncioApi = inject(AnuncioApiService);

  readonly publicacoes = signal<Publicacao[]>([]);

  /**
   * A lista aparece 3 vezes seguidas. O usuário fica sempre na cópia do meio: quando a rolagem
   * passa para a 1ª ou a 3ª cópia, pulamos (sem animação) para o mesmo card na cópia do meio.
   * Assim o carrossel anda sem fim, mesmo numa tela larga onde todos os cards caberiam.
   */
  get slides(): { post: Publicacao; copia: boolean }[] {
    return [0, 1, 2].flatMap((copia) =>
      this.publicacoes().map((post) => ({ post, copia: copia !== 1 })),
    );
  }

  /** Velocidade do deslize automático (pixels por segundo). */
  private readonly velocidade = 45;
  private quadro = 0;
  private ultimoQuadro = 0;
  /** Posição exata do deslize (scrollLeft arredonda; guardamos o valor com fração). */
  private posicao = 0;
  /** Depois de uma seta ou ponto, o deslize espera a animação dela terminar. */
  private esperarAte = 0;
  private fimDaRolagem: ReturnType<typeof setTimeout> | null = null;
  private pausado = false;

  constructor() {
    // Só no navegador (não durante a pré-renderização no servidor)
    afterNextRender(() => {
      this.logado.set(this.auth.isAuthenticated());
      this.carregarPublicacoes();
      this.iniciarAutomatico();
    });
    inject(DestroyRef).onDestroy(() => {
      // no servidor (SSR) a animação nunca começa e cancelAnimationFrame não existe
      if (this.quadro) cancelAnimationFrame(this.quadro);
      if (this.fimDaRolagem) clearTimeout(this.fimDaRolagem);
    });
  }

  private carregarPublicacoes(): void {
    this.anuncioApi.obterPaginaFeed(1).subscribe({
      next: (pagina) => {
        this.publicacoes.set(
          pagina.result.map((anuncio) => {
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

  alternarTema(): void {
    this.tema.alternar();
  }

  /** Foco pelo teclado (Tab) dentro do carrossel: pausa o deslize. Clique do mouse não pausa. */
  aoFocar(evento: FocusEvent): void {
    this.pausado = (evento.target as Element | null)?.matches(':focus-visible') ?? false;
  }

  pausar(valor: boolean): void {
    this.pausado = valor;
  }

  /** Setas: anda um card para o lado, sem fim. */
  rolar(direcao: 1 | -1): void {
    const trilho = this.trilho?.nativeElement;
    if (!trilho) return;
    this.esperarAte = performance.now() + 700;
    this.normalizar(); // garante que há cards dos dois lados antes de andar
    if (typeof trilho.scrollBy === 'function') {
      trilho.scrollBy({ left: direcao * this.passo(), behavior: 'smooth' });
    } else {
      trilho.scrollLeft += direcao * this.passo();
    }
  }

  /** Pontos: vai direto para uma publicação (na cópia do meio). */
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
    this.ativo.set(indice);
  }

  /** Ao rolar: destaca o ponto do card do centro e, quando a rolagem para, volta à cópia do meio. */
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
    this.ativo.set(melhor % this.publicacoes().length);

    if (this.fimDaRolagem) clearTimeout(this.fimDaRolagem);
    this.fimDaRolagem = setTimeout(() => this.normalizar(), 150);
  }

  /** Deslize contínuo e automático, quadro a quadro. */
  private iniciarAutomatico(): void {
    const quadro = (agora: number) => {
      this.quadro = requestAnimationFrame(quadro);
      const tempo = this.ultimoQuadro ? Math.min(agora - this.ultimoQuadro, 100) : 0;
      this.ultimoQuadro = agora;
      const trilho = this.trilho?.nativeElement;
      if (!trilho) return;
      // pausado, ou uma seta/ponto ainda animando: só acompanha a posição atual
      if (this.pausado || agora < this.esperarAte) {
        this.posicao = trilho.scrollLeft;
        return;
      }
      // se a pessoa rolou com o dedo/mouse, continua de onde ela parou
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

  /** Largura de um card + o espaço entre eles. */
  private passo(): number {
    const trilho = this.trilho?.nativeElement;
    const card = trilho?.querySelector<HTMLElement>('.post-card');
    if (!trilho || !card) return 0;
    return card.offsetWidth + parseFloat(getComputedStyle(trilho).columnGap || '0');
  }

  /** Se a rolagem saiu da cópia do meio, pula para o card equivalente nela (sem animação). */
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
