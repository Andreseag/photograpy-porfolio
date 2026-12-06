import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import SessionForm from "./SessionForm.astro";
import { emptySession } from "../lib/sessions";

describe("Formulario de sesión", () => {
  it('el formulario de sesión ofrece el tipo "Navidad"', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(SessionForm, {
      props: { values: emptySession(), clients: [], submitLabel: "Guardar" },
    });

    expect(html).toMatch(/<option[^>]*value="Navidad"[^>]*>Navidad<\/option>/);
  });
});
