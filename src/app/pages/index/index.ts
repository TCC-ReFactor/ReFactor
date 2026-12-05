import { afterNextRender, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { TemaService } from '../../tema.service';
import { AnnouncementsCarousel } from '../shared/announcements-carousel/announcements-carousel';

@Component({
  selector: 'app-index',
  imports: [RouterLink, AnnouncementsCarousel],
  templateUrl: './index.html',
  styleUrls: ['./index.css'],
  host: { '[class.escuro]': 'escuro()' },
})
export class Index {
  private readonly auth = inject(AuthService);

  private readonly tema = inject(TemaService);
  /** Tema do site inteiro (o mesmo em todas as páginas). */
  readonly escuro = this.tema.escuro;
  /** Com sessão salva, o botão do topo leva aos anúncios em vez do login. */
  readonly logado = signal(false);

  constructor() {
    // Só no navegador (não durante a pré-renderização no servidor)
    afterNextRender(() => this.logado.set(this.auth.isAuthenticated()));
  }

  alternarTema(): void {
    this.tema.alternar();
  }
}
