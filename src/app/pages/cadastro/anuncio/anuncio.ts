import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";

@Component({
  selector: "app-anuncio",
  imports: [FormsModule, RouterLink],
  templateUrl: "./anuncio.html",
  styleUrl: "./anuncio.css",
})
export class Anuncio {

  constructor(
  
    private readonly router: Router,
  ) {}
}


