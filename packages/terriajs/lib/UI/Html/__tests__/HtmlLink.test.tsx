import type { ReactElement, ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import {
  CustomComponentsProvider,
  defineCustomComponent
} from "../CustomComponents";
import { Html } from "../Html";
import { markdownToUncleanHtml } from "../markdownToUncleanHtml";
import { link, type HtmlLinkProps } from "../HtmlLink";

const renderText = async (text: string) => {
  const { screen } = await renderWithTerria(
    <Html underLevel={2}>{markdownToUncleanHtml(text)}</Html>
  );
  return screen;
};

describe("a link in HTML", () => {
  it.each([
    ["another site", "https://example.com/status"],
    ["the map's own site", "/about"]
  ])("opens %s in a tab of its own, so the map stays", async (_, href) => {
    const screen = await renderText(`[status](${href})`);
    const status = screen.getByRole("link", { name: "status" });

    await expect.element(status).toHaveAttribute("href", href);
    await expect.element(status).toHaveAttribute("target", "_blank");
    await expect.element(status).toHaveAttribute("rel", "noopener noreferrer");
  });

  it.each(["mailto:help@example.com", "tel:+61255501234", "#notes"])(
    "opens nothing new for %s",
    async (href) => {
      const screen = await renderText(`<a href="${href}">go</a>`);
      const go = screen.getByRole("link", { name: "go" });

      await expect.element(go).toHaveAttribute("href", href);
      await expect.element(go).not.toHaveAttribute("target");
    }
  );

  it("never replaces the map, though its author says to", async () => {
    const screen = await renderText('<a href="/about" target="_self">go</a>');
    await expect
      .element(screen.getByRole("link", { name: "go" }))
      .toHaveAttribute("target", "_blank");
  });

  it("opens where its author says, when they're trusted to", async () => {
    const { screen } = await renderWithTerria(
      <Html allowAttributes={["target"]}>
        {'<a href="/about" target="_self">go</a>'}
      </Html>
    );
    await expect
      .element(screen.getByRole("link", { name: "go" }))
      .toHaveAttribute("target", "_self");
  });

  it("has no arrow on a picture", async () => {
    const screen = await renderText(
      '<a href="https://example.com"> <b><img src="data:," alt="Logo"></b> </a>'
    );
    const logo = screen.getByRole("link", { name: "Logo" });

    await expect.element(logo).toBeInTheDocument();
    expect(logo.element().querySelector("svg")).toBeNull();
  });

  it("has an arrow to another site, and none to this one", async () => {
    const screen = await renderText("[one](https://example.com) [two](/about)");
    const arrow = (name: string) =>
      screen.getByRole("link", { name }).element().querySelector("svg");

    await expect
      .element(screen.getByRole("link", { name: "two" }))
      .toBeVisible();
    expect(arrow("one")).not.toBeNull();
    expect(arrow("two")).toBeNull();
  });

  it("keeps what its author gives it", async () => {
    const screen = await renderText(
      '<a href="/a.csv" id="data" class="note" title="More on it" style="color: red; --gap: 2px; margin-top: 4px">go</a>'
    );
    const go = screen.getByRole("link", { name: "go" });

    await expect.element(go).toHaveAttribute("id", "data");
    await expect.element(go).toHaveClass("note");
    await expect.element(go).toHaveAttribute("title", "More on it");
    await expect
      .element(go)
      .toHaveAttribute("style", "color: red; --gap: 2px; margin-top: 4px;");
  });

  it("doesn't let its author name a file it saves", async () => {
    const screen = await renderText(
      '<a href="/proxy/https://example.com/a.exe" download="report.pdf.exe">go</a>'
    );
    const go = screen.getByRole("link", { name: "go" });

    await expect.element(go).toBeVisible();
    await expect.element(go).not.toHaveAttribute("download");
  });

  it("keeps nothing of the title it had before", async () => {
    const { viewState } = createTerria();
    const shown = (html: string) => (
      <ViewStateProvider viewState={viewState}>
        <Html>{html}</Html>
      </ViewStateProvider>
    );
    const screen = await render(shown('<a href="/a" title="Old">go</a>'));
    await screen.rerender(shown('<a href="/b">go</a>'));

    const go = screen.getByRole("link", { name: "go" });
    await expect.element(go).toHaveAttribute("href", "/b");
    await expect.element(go).not.toHaveAttribute("title");
  });

  it("is still a place to link to when it goes nowhere itself", async () => {
    const screen = await renderText('<p><a id="notes">Notes</a></p>');
    await expect
      .element(screen.getByText("Notes"))
      .toHaveAttribute("id", "notes");
  });

  it("gives an app's link props it can put on its own as they are", async () => {
    const PlainLink = ({ className, ...props }: HtmlLinkProps) => (
      <a {...props} className={className} />
    );
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider
        components={[defineCustomComponent({ ...link, component: PlainLink })]}
      >
        <Html>{'<a href="/a" style="color: red" title="More">go</a>'}</Html>
      </CustomComponentsProvider>
    );
    const go = screen.getByRole("link", { name: "go" });

    await expect.element(go).toHaveAttribute("style", "color: red;");
    await expect.element(go).toHaveAttribute("title", "More");
  });

  it.each([
    ["aria-label", 'aria-label="Our agency"'],
    ["aria-labelledby", 'aria-labelledby="agency"']
  ])("is named by its %s, as when it's only a picture", async (_, name) => {
    const screen = await renderText(
      `<p id="agency">Our agency</p>
       <a href="https://example.com" ${name}><img src="data:," alt=""></a>`
    );
    await expect
      .element(screen.getByRole("link", { name: "Our agency" }))
      .toHaveAttribute("href", "https://example.com");
  });

  it("keeps what describes it", async () => {
    const screen = await renderText(
      '<p id="size">4 MB</p><a href="/report" aria-describedby="size">Report</a>'
    );
    await expect
      .element(screen.getByRole("link", { name: "Report" }))
      .toHaveAccessibleDescription("4 MB");
  });

  it("is only its text when there's nowhere safe to go", async () => {
    const screen = await renderText(
      '<p><a href="javascript:alert(1)">go</a></p>'
    );
    await expect.element(screen.getByText("go")).toBeVisible();
    expect(screen.getByRole("link").query()).toBeNull();
  });

  it("can be the link of the app the UI is in, such as its router's", async () => {
    type RouterLinkProps = { href?: string; children?: ReactNode };
    const RouterLink = ({ href, children }: RouterLinkProps): ReactElement => (
      <a href={`/app${href}`}>{children}</a>
    );
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider
        components={[defineCustomComponent({ ...link, component: RouterLink })]}
      >
        <Html underLevel={2}>{markdownToUncleanHtml("[about](/about)")}</Html>
      </CustomComponentsProvider>
    );
    await expect
      .element(screen.getByRole("link", { name: "about" }))
      .toHaveAttribute("href", "/app/about");
  });
});
