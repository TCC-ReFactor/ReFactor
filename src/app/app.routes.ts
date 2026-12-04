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
      { path: 'perfil/:id', component: Perfil },
      { path: 'cadastro/anuncio', loadComponent: () => import('./pages/cadastro/anuncio/anuncio').then((m) => m.Anuncio) },
      { path: 'cadastro/lote', loadComponent: () => import('./pages/cadastro/lote/lote').then((m) => m.Lote) },
      // Itens e componentes agora ficam na mesma página do lote
      { path: 'cadastro/item', redirectTo: '/cadastro/lote' },
      { path: 'cadastro/componente', redirectTo: '/cadastro/lote' },
      { path: 'anuncios/:id/editar', loadComponent: () => import('./pages/perfil/editar-anuncio').then((m) => m.EditarAnuncio) },
      { path: 'feed', component: Feed },
      { path: 'ad-detail/:id', component: AdDetail }
    ]
  }
];

export const routes: Routes = [
  ...publicRoutes,
  { path: '', redirectTo: 'index', pathMatch: 'full' },
  ...privateRoutes,
  // qualquer outro endereço: página "não encontrada"
  { path: '**', loadComponent: () => import('./pages/nao-encontrada/nao-encontrada').then((m) => m.NaoEncontrada) },
];
