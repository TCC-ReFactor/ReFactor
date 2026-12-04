import { anuncioParaFeed } from "./ads-data";

describe("anuncioParaFeed", () => {
  it("maps announcement data and leaves unavailable fields unset", () => {
    const ad = anuncioParaFeed({
      id: 42,
      titulo: "  Computador  ",
      descricao: "  Em bom estado  ",
      ad_status: "ativo",
    });

    expect(ad.id).toBe("42");
    expect(ad.title).toBe("Computador");
    expect(ad.description).toBe("Em bom estado");
    expect(ad.price).toBeUndefined();
    expect(ad.photo).toBeUndefined();
    expect(ad.categoria).toBeUndefined();
    expect(ad.condicao).toBeUndefined();
  });

  it("maps optional metadata supplied by the API", () => {
    const ad = anuncioParaFeed({
      id: 7,
      titulo: "Monitor",
      descricao: "Tela em bom estado",
      preco: "350",
      fotos: ["/uploads/monitor.png"],
      tipo: "monitor",
      condicao: "seminovo",
    });

    expect(ad.price).toBe(350);
    expect(ad.photo).toBe("/uploads/monitor.png");
    expect(ad.categoria).toBe("monitores");
    expect(ad.condicao).toBe("seminovo");
  });

  it("preserves the seller ID for navigating to their profile", () => {
    const ad = anuncioParaFeed({
      id: 7,
      titulo: "Monitor",
      id_responsavel: { responsible_id: 15, nome: "Usuário" },
    });

    expect(ad.sellerId).toBe("15");
  });
});
