import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import GalleryCover from "./GalleryCover.astro";

const photo = (n: number) => ({ filename: `foto-${n}.jpeg`, url: `https://fotos.test/foto-${n}.jpeg` });

describe("Portada genérica", () => {
  it('muestra la primera foto, el agradecimiento y el botón "Mira tu galería aquí", sin nada navideño', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(GalleryCover, { props: { photos: [1, 2].map(photo) } });

    expect(html).toContain('src="https://fotos.test/foto-1.jpeg"');
    expect(html).not.toContain("foto-2.jpeg");
    expect(html).toContain("Gracias por confiar en Laura Rodríguez Fotografía");
    expect(html).toMatch(/<a[^>]*href="#galeria"[^>]*>\s*Mira tu galería aquí\s*<\/a>/);
    expect(html).not.toContain("Navidad");
  });
});
