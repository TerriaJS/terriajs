import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { ConfigStrata } from "../../../../Models/Config/TerriaConfig";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import {
  CustomComponentsProvider,
  defineCustomComponent
} from "../../../Html/CustomComponents";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { createTerria } from "../../../test/terria";
import { Branding } from "../Branding";

describe("Branding", () => {
  it("shows Terria's logo when the map's config has no branding", async () => {
    const { screen } = await renderWithTerria(<Branding />);

    const logo = screen.container.querySelector("img");
    expect(logo?.getAttribute("src")).toBe("images/terria_logo.png");
  });

  it("shows the map's own branding from its config, without anything unsafe in it", async () => {
    const { screen } = await renderWithTerria(<Branding />, (terria) =>
      runInAction(() =>
        terria.configParameters.update(ConfigStrata.definition, {
          brandBarElements: [
            '<a href="https://example.org" target="_blank"><img src="our-logo.png" alt="Our map" onerror="alert(1)"></a><script>alert(1)</script>'
          ]
        })
      )
    );

    await expect.element(screen.getByAltText("Our map")).toBeInTheDocument();
    expect(screen.container.querySelector("script")).toBeNull();
    expect(
      screen.getByAltText("Our map").element().hasAttribute("onerror")
    ).toBe(false);
    const link = screen.getByRole("link").element();
    expect(link.getAttribute("target")).toBe("_blank");
    // The page it opens can't reach back to the map's
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("shows the app's own link, told where the config has it open", async () => {
    const appLink = defineCustomComponent({
      name: "a",
      parse: ({ href, target }) => ({ href, target }),
      component: ({ href, target }: { href?: string; target?: string }) => (
        <code>
          {href} in {target}
        </code>
      )
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[appLink]}>
        <Branding />
      </CustomComponentsProvider>
    );

    await expect
      .element(screen.getByText("http://terria.io in _blank"))
      .toBeVisible();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <Branding className={className} />
        </ViewStateProvider>
      ),
      "tjs-branding"
    );
  });
});
