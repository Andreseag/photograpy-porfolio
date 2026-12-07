import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import ChristmasCover from "./ChristmasCover.astro";

const photo = (n: number) => ({ filename: `foto-${n}.jpeg`, url: `https://fotos.test/foto-${n}.jpeg` });

async function render(photos: { filename: string; url: string }[]) {
  const container = await AstroContainer.create();
  return container.renderToString(ChristmasCover, { props: { photos } });
}

describe("Portada navideña", () => {
  it('la portada muestra la estrella, "¡Feliz Navidad!", el botón "Mira tu galería aquí" y el agradecimiento', async () => {
    const html = await render([1, 2, 3, 4, 5, 6].map(photo));

    expect(html).toMatch(/<svg[^>]*aria-label="Estrella de Navidad"/);
    expect(html).toContain("¡Feliz Navidad!");
    expect(html).toMatch(/<(a|button)[^>]*>\s*Mira tu galería aquí\s*<\/(a|button)>/);
    expect(html).toContain("Gracias por confiar en Laura Rodríguez Fotografía");
  });

  it("el árbol muestra las 6 primeras fotos en orden de subida", async () => {
    const html = await render([1, 2, 3, 4, 5, 6, 7, 8].map(photo));

    expect(imageSources(html)).toEqual([
      "https://fotos.test/foto-1.jpeg",
      "https://fotos.test/foto-2.jpeg",
      "https://fotos.test/foto-3.jpeg",
      "https://fotos.test/foto-4.jpeg",
      "https://fotos.test/foto-5.jpeg",
      "https://fotos.test/foto-6.jpeg",
    ]);
  });

  it("con menos de 6 fotos, se repiten hasta completar el árbol", async () => {
    const html = await render([1, 2].map(photo));

    expect(imageSources(html)).toEqual([
      "https://fotos.test/foto-1.jpeg",
      "https://fotos.test/foto-2.jpeg",
      "https://fotos.test/foto-1.jpeg",
      "https://fotos.test/foto-2.jpeg",
      "https://fotos.test/foto-1.jpeg",
      "https://fotos.test/foto-2.jpeg",
    ]);
  });
});

describe("Animación del árbol", () => {
  it("cada polaroid entra por su lado: 1 y 5 desde abajo, 2 y 4 desde la izquierda, 3 y 6 desde la derecha", async () => {
    const html = await render([1, 2, 3, 4, 5, 6].map(photo));

    expect(polaroidAttr(html, "data-from")).toEqual([
      "bottom", // 1
      "left", // 2
      "right", // 3
      "left", // 4
      "bottom", // 5
      "right", // 6
    ]);
  });

  it("las polaroids entran en el orden 4, 5, 6, 2, 3, 1", async () => {
    const html = await render([1, 2, 3, 4, 5, 6].map(photo));

    // Turno de entrada de cada posición del árbol (1 = entra primero)
    expect(polaroidAttr(html, "data-turn")).toEqual([
      "6", // posición 1 (arriba) entra la última
      "4", // posición 2
      "5", // posición 3
      "1", // posición 4 (base, izquierda) entra la primera
      "2", // posición 5
      "3", // posición 6
    ]);
  });
});

describe("Animación del título", () => {
  it('el título es un dibujo vectorial, una forma por letra, y conserva "¡Feliz Navidad!" para lectores de pantalla', async () => {
    const html = await render([1, 2, 3, 4, 5, 6].map(photo));
    const title = html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? "";

    // Nombre accesible: la frase completa
    expect(title).toMatch(/aria-label="¡Feliz Navidad!"/);
    // "¡Feliz Navidad!" tiene 14 letras y signos sin contar el espacio: ¡ F e l i z N a v i d a d !
    expect(title.match(/<path\b/g)).toHaveLength(14);
  });
});

describe("Ir a la galería", () => {
  it('el botón "Mira tu galería aquí" lleva al inicio de la galería', async () => {
    const html = await render([1, 2, 3, 4, 5, 6].map(photo));

    expect(html).toMatch(/<a[^>]*href="#galeria"[^>]*>\s*Mira tu galería aquí\s*<\/a>/);
  });
});

// Valor de un atributo en cada polaroid, en orden de posición en el árbol
function polaroidAttr(html: string, attr: string) {
  return [...html.matchAll(/<li[^>]*class="polaroid[^"]*"[^>]*>/g)].map(
    (m) => m[0].match(new RegExp(`${attr}="([^"]*)"`))?.[1],
  );
}

// Las fotos de la portada, en el orden en que aparecen
function imageSources(html: string) {
  return [...html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
}
