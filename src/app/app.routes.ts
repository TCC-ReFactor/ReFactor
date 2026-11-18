import { Routes } from '@angular/router';
import { authGuard } from './auth/guard.service';
import { Index } from './pages/index';
import { CadastroUser } from './pages/cadastro/org-resp/cadastro-user';
import { Login } from './pages/login/login';
import { Perfil } from './pages/perfil/perfil';
import { Feed } from "./pages/feed/feed";
import { AdDetail } from "./pages/feed/ad-detail";

const publicRoutes: Routes = [
  { path: 'index', component: Index },
  { path: 'cadastro-user', component: CadastroUser },
  { path: 'login', component: Login },

];

const privateRoutes: Routes = [
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: 'perfil', component: Perfil },
      { path: 'cadastro/anuncio', loadComponent: () => import('./pages/cadastro/anuncio/anuncio').then((m) => m.Anuncio) },
      { path: 'cadastro/lote', loadComponent: () => import('./pages/cadastro/lote/lote').then((m) => m.Lote) },
      { path: 'cadastro/item', loadComponent: () => import('./pages/cadastro/item/item').then((m) => m.Item) },
      { path: 'cadastro/componente', loadComponent: () => import('./pages/cadastro/componente/componente').then((m) => m.Componente) },
      { path: 'anuncios/:id/editar', loadComponent: () => import('./pages/perfil/editar-anuncio').then((m) => m.EditarAnuncio) },
      { path: 'feed', component: Feed },
      { path: 'ad-detail/:id', component: AdDetail }
    ]
  }
];

export const routes: Routes = [
  ...publicRoutes,
  { path: '', redirectTo: 'index', pathMatch: 'full' },
  ...privateRoutes
];
