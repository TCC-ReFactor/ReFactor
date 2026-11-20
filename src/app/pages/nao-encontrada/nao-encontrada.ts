import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

/** Página mostrada para qualquer endereço que não existe no site. */
@Component({
  selector: "app-nao-encontrada",
  imports: [RouterLink],
  template: `
    <main class="nao-encontrada">
      <img class="nao-encontrada__logo" src="/img/refac_logo.png" alt="ReFactor" />
      <p class="nao-encontrada__codigo">404</p>
      <h1>Página não encontrada</h1>
      <p class="nao-encontrada__texto">O endereço que você abriu não existe ou foi movido.</p>
      <div class="nao-encontrada__acoes">
        <a class="nao-encontrada__botao" routerLink="/index">Ir para o início</a>
        <a class="nao-encontrada__link" routerLink="/feed">Ver anúncios</a>
      </div>
    </main>
  `,
  styles: `
    .nao-encontrada {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.75rem;
      min-height: 100vh;
      padding: 2rem 1rem;
      background: linear-gradient(160deg, var(--verde-950), var(--verde-800));
      color: var(--verde-100);
      text-align: center;
      font-family: var(--fonte-texto);
    }
    .nao-encontrada__logo { width: 72px; height: auto; }
    .nao-encontrada__codigo {
      margin: 0;
      color: var(--verde-400);
      font-family: var(--fonte-titulo);
      font-size: clamp(4rem, 14vw, 7rem);
      font-weight: 800;
      line-height: 1;
    }
    h1 { margin: 0; color: var(--branco); font-family: var(--fonte-titulo); font-size: 1.6rem; }
    .nao-encontrada__texto { margin: 0 0 0.75rem; max-width: 34ch; }
    .nao-encontrada__acoes { display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem; align-items: center; }
    .nao-encontrada__botao {
      padding: 0.7rem 1.4rem;
      border-radius: 999px;
      background: var(--verde-500);
      color: var(--verde-950);
      font-weight: 700;
    }
    .nao-encontrada__botao:hover { background: var(--verde-400); }
    .nao-encontrada__link { color: var(--verde-200); text-decoration: underline; text-underline-offset: 3px; }
    a:focus-visible { outline: 3px solid var(--verde-400); outline-offset: 3px; }
  `,
})
export class NaoEncontrada {}
