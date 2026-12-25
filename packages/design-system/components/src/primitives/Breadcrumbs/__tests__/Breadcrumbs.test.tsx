import { I18nProvider } from "react-aria-components/I18nProvider";
import type { Key } from "react-aria-components/Breadcrumbs";
import { describe, expect, it, vi } from "vitest";
import { render, type RenderResult } from "vitest-browser-react";
import { userEvent, type Locator } from "vitest/browser";
import { Breadcrumbs, type BreadcrumbsProps } from "..";

const renderTrail = (
  props: Partial<BreadcrumbsProps> = {}
): Promise<RenderResult> =>
  render(
    <Breadcrumbs {...props}>
      <Breadcrumbs.Item href="#home">Home</Breadcrumbs.Item>
      <Breadcrumbs.Item href="#catalogue">Catalogue</Breadcrumbs.Item>
      <Breadcrumbs.Item href="#transport">Transport</Breadcrumbs.Item>
    </Breadcrumbs>
  );

// Those shown: a collapsible trail also has a … item, hidden until it collapses
const separators = (container: HTMLElement): Element[] =>
  [...container.querySelectorAll('[data-tds="breadcrumbs-separator"]')].filter(
    (separator) => separator.checkVisibility()
  );

describe("Breadcrumbs", () => {
  it("is a navigation landmark named Breadcrumbs unless named otherwise", async () => {
    const screen = await renderTrail();
    await expect
      .element(screen.getByRole("navigation", { name: "Breadcrumbs" }))
      .toBeInTheDocument();

    const named = await renderTrail({ "aria-label": "Catalogue path" });
    await expect
      .element(named.getByRole("navigation", { name: "Catalogue path" }))
      .toBeInTheDocument();
  });

  // React Aria names the list, in the app's language; the landmark reads the
  // same, not a second name of its own
  it("names its landmark as its list, in the app's language", async () => {
    const screen = await render(
      <I18nProvider locale="fr-FR">
        <Breadcrumbs>
          <Breadcrumbs.Item href="#home">Accueil</Breadcrumbs.Item>
        </Breadcrumbs>
      </I18nProvider>
    );
    const listName = screen
      .getByRole("list")
      .element()
      .getAttribute("aria-label");

    expect(listName).not.toBe("Breadcrumbs");
    await expect
      .element(screen.getByRole("navigation"))
      .toHaveAccessibleName(listName ?? "");
  });

  it("is named by what it's labelled by", async () => {
    const screen = await render(
      <>
        <h2 id="trail-heading">Folder path</h2>
        <Breadcrumbs aria-labelledby="trail-heading">
          <Breadcrumbs.Item href="#home">Home</Breadcrumbs.Item>
        </Breadcrumbs>
      </>
    );

    await expect
      .element(screen.getByRole("navigation", { name: "Folder path" }))
      .toBeInTheDocument();
  });

  it("turns its separators to point the way it reads, right to left too", async () => {
    const screen = await render(
      <div dir="rtl">
        <Breadcrumbs>
          <Breadcrumbs.Item href="#home">Home</Breadcrumbs.Item>
          <Breadcrumbs.Item href="#catalogue">Catalogue</Breadcrumbs.Item>
        </Breadcrumbs>
      </div>
    );
    const [separator] = separators(screen.container);
    if (!separator) throw new Error("No separator");

    expect(getComputedStyle(separator).rotate).toBe("180deg");
  });

  it("links every item but the last, which is the current page", async () => {
    const screen = await renderTrail();

    await expect
      .element(screen.getByRole("link", { name: "Home" }))
      .toHaveAttribute("href", "#home");
    await expect
      .element(screen.getByText("Transport"))
      .toHaveAttribute("aria-current", "page");
  });

  it("puts a separator between items, not after the last", async () => {
    const screen = await renderTrail();

    expect(separators(screen.container)).toHaveLength(2);
    for (const separator of separators(screen.container)) {
      expect(separator.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("takes a custom separator", async () => {
    const screen = await renderTrail({ separator: "/" });

    expect(separators(screen.container).map((s) => s.textContent)).toEqual([
      "/",
      "/"
    ]);
  });

  it("calls onAction with the pressed item's id", async () => {
    const onAction = vi.fn();
    const screen = await render(
      <Breadcrumbs onAction={onAction}>
        <Breadcrumbs.Item id="root">Data catalogue</Breadcrumbs.Item>
        <Breadcrumbs.Item id="roads">Roads</Breadcrumbs.Item>
      </Breadcrumbs>
    );

    await userEvent.click(screen.getByText("Data catalogue"));

    expect(onAction).toHaveBeenCalledWith("root");
  });
  describe("in less space than it needs", () => {
    // Earlier tests leave the pointer where the trail renders, over it
    const renderLongTrail = async (
      width: number,
      onAction: (id: Key) => void = vi.fn()
    ): Promise<RenderResult> => {
      const screen = await render(
        <div style={{ inlineSize: width }}>
          <Breadcrumbs onAction={onAction}>
            <Breadcrumbs.Item id="catalogue">Catalogue</Breadcrumbs.Item>
            <Breadcrumbs.Item id="environment">Environment</Breadcrumbs.Item>
            <Breadcrumbs.Item id="water">Water and rainfall</Breadcrumbs.Item>
            <Breadcrumbs.Item id="gauges">River gauges</Breadcrumbs.Item>
            <Breadcrumbs.Item id="levels">Daily levels</Breadcrumbs.Item>
          </Breadcrumbs>
        </div>
      );
      await userEvent.unhover(screen.getByRole("navigation"));
      return screen;
    };

    // After the first item, in place of the items collapsed after it
    const ellipsis = (screen: RenderResult): Locator =>
      screen.getByRole("button", { name: "Show the whole path" });

    it("puts … in place of the items between its first and last", async () => {
      const screen = await renderLongTrail(260);

      await expect.element(ellipsis(screen)).toBeVisible();
      await expect
        .element(screen.getByRole("link", { name: "Catalogue" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("link", { name: "Daily levels" }))
        .toBeVisible();
      expect(
        screen.getByRole("link", { name: "Environment" }).query()
      ).toBeNull();
    });

    // Only once every one has given way is the current page's name cut short
    it.each([
      { width: 260, shown: [] },
      { width: 400, shown: ["River gauges"] }
    ])(
      "collapses as many of the items between its first and last as it must, in $width px",
      async ({ width, shown }) => {
        const screen = await renderLongTrail(width);
        await expect.element(ellipsis(screen)).toBeVisible();

        const shownBetween = ["Water and rainfall", "River gauges"].filter(
          (name) =>
            screen.getByRole("link", { name }).query()?.checkVisibility()
        );
        expect(shownBetween).toEqual(shown);
      }
    );

    it("shows the whole trail in a popup on its …, to go to any item", async () => {
      const onAction = vi.fn();
      const screen = await renderLongTrail(260, onAction);

      await ellipsis(screen).hover();
      const environment = screen.getByRole("link", { name: "Environment" });
      await expect.element(environment).toBeVisible();
      await environment.click();

      expect(onAction).toHaveBeenCalledWith("environment");
    });

    it("shows the whole trail when its … has keyboard focus", async () => {
      const screen = await renderLongTrail(260);

      await userEvent.tab();
      await userEvent.tab();

      const trigger = screen.getByRole("button", {
        name: "Show the whole path"
      });
      await expect.element(trigger).toHaveFocus();
      // Its focus ring, as the links have
      await expect.element(trigger).toHaveAttribute("data-focus-visible");
      await expect
        .element(screen.getByRole("link", { name: "Water and rainfall" }))
        .toBeVisible();
    });

    it("shows every item once there's room for them", async () => {
      const screen = await renderLongTrail(1000);

      await expect
        .element(screen.getByRole("link", { name: "Water and rainfall" }))
        .toBeVisible();
      expect(ellipsis(screen).query()).toBeNull();
    });
  });
});
