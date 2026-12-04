import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Client
  },
  {
    path: 'index',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'cadastro-user',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'login',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'perfil',
    renderMode: RenderMode.Client
  },
  {
    path: 'perfil/:id',
    renderMode: RenderMode.Client
  },
  {
    // página privada: no servidor não há login salvo, então ela precisa ser montada no navegador
    path: 'feed',
    renderMode: RenderMode.Client
  },
  {
    path: 'cadastro/anuncio',
    renderMode: RenderMode.Client
  },
  {
    path: 'cadastro/lote',
    renderMode: RenderMode.Client
  },
  {
    path: 'cadastro/item',
    renderMode: RenderMode.Client
  },
  {
    path: 'cadastro/componente',
    renderMode: RenderMode.Client
  },
  {
    path: 'ad-detail/:id',
    renderMode: RenderMode.Client
  },
  {
    path: 'anuncios/:id/editar',
    renderMode: RenderMode.Client
  },
  {
    // endereços desconhecidos são montados no navegador, que mostra a página 404
    path: '**',
    renderMode: RenderMode.Client
  }
];
