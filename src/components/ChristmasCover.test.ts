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

// Las fotos de la portada, en el orden en que aparecen
function imageSources(html: string) {
  return [...html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
}
