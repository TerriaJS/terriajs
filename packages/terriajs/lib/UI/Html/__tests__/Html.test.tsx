import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import { Html } from "../Html";
import { markdownToUncleanHtml } from "../markdownToUncleanHtml";

describe("Html", () => {
  it("shows what Markdown makes, with TerriaJS's own link", async () => {
    const { screen } = await renderWithTerria(
      <Html>
        {markdownToUncleanHtml(
          "The server is **down**. See [status](https://example.com/status)."
        )}
      </Html>
    );

    expect(screen.getByText("down").element().tagName).toBe("STRONG");
    await expect
      .element(screen.getByRole("link", { name: "status" }))
      .toHaveAttribute("target", "_blank");
  });

  it("reads no Markdown itself", async () => {
    const { screen } = await renderWithTerria(<Html>Kept **as is**</Html>);
    await expect.element(screen.getByText("Kept **as is**")).toBeVisible();
  });

  it("nests its headings under the level it's given", async () => {
    const { screen } = await renderWithTerria(
      <Html underLevel={3}>{"<h1>Sources</h1>"}</Html>
    );
    await expect
      .element(screen.getByRole("heading", { name: "Sources", level: 4 }))
      .toBeVisible();
  });

  it("keeps nothing of what it showed before", async () => {
    const { viewState } = createTerria();
    const shown = (html: string) => (
      <ViewStateProvider viewState={viewState}>
        <Html>{html}</Html>
      </ViewStateProvider>
    );
    const screen = await render(shown('<p class="old" title="Old">One</p>'));
    await screen.rerender(shown('<p class="new">Two</p>'));

    const paragraph = screen.getByText("Two");
    await expect.element(paragraph).toHaveAttribute("class", "new");
    await expect.element(paragraph).not.toHaveAttribute("title");
  });
});
