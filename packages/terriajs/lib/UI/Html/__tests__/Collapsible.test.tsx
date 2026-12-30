import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { renderWithTerria } from "../../test/renderWithTerria";
import { collapsible, type CollapsibleProps } from "../Collapsible";
import {
  CustomComponentsProvider,
  defineCustomComponent
} from "../CustomComponents";
import { Html } from "../Html";
import { markdownToUncleanHtml } from "../markdownToUncleanHtml";

const renderText = (text: string) =>
  renderWithTerria(<Html underLevel={3}>{markdownToUncleanHtml(text)}</Html>);

describe("<collapsible>", () => {
  it("shows its contents when its title is pressed", async () => {
    const { screen } = await renderText(
      '<collapsible title="About **this**"><p>Surveyed in May.</p></collapsible>'
    );
    const title = screen.getByRole("button", { name: "About this" });
    const contents = screen.getByText("Surveyed in May.");
    await expect.element(title).toBeVisible();
    await expect.element(contents).not.toBeVisible();

    await userEvent.click(title);
    await expect.element(contents).toBeVisible();
  });

  it("puts its title among the headings of where it is", async () => {
    const { screen } = await renderText(
      '<collapsible title="About"></collapsible>'
    );
    await expect
      .element(screen.getByRole("heading", { name: "About", level: 4 }))
      .toBeVisible();
  });

  it.each([
    ['open="true"', "true"],
    ['open=""', "false"]
  ])("starts as %s says", async (open, isExpanded) => {
    const { screen } = await renderText(
      `<collapsible title="About" ${open}></collapsible>`
    );
    await expect
      .element(screen.getByRole("button", { name: "About" }))
      .toHaveAttribute("aria-expanded", isExpanded);
  });

  it("has a name without a title", async () => {
    const { screen } = await renderText("<collapsible>Text</collapsible>");
    await expect
      .element(screen.getByRole("button", { name: "Collapsible" }))
      .toBeVisible();
  });

  it.each([
    [
      "a web address",
      "Source: https://example.com",
      "Source: https://example.com"
    ],
    ["a link", "Our [**data**](https://example.com)", "Our data"],
    [
      "a custom component",
      "Data <collapsible>inside</collapsible>",
      "Data inside"
    ]
  ])(
    "has only the text of %s in its title, as it's a button",
    async (_, title, name) => {
      const { screen } = await renderText(
        `<collapsible title="${title}">Text</collapsible>`
      );
      const button = screen.getByRole("button", { name });

      await expect.element(button).toHaveTextContent(name);
      expect(button.element().querySelector("a, button")).toBeNull();
    }
  );

  it("holds others", async () => {
    const { screen } = await renderText(
      '<collapsible title="Outer" open="true"><collapsible title="Inner" open="true"><p>Deep</p></collapsible></collapsible>'
    );
    await expect.element(screen.getByText("Deep")).toBeVisible();
  });

  it("puts the title of one inside it a level under its own, down to the last", async () => {
    const { screen } = await renderText(
      `<collapsible title="One" open="true">
         <collapsible title="Two" open="true">
           <collapsible title="Three" open="true">
             <collapsible title="Four">Text</collapsible>
           </collapsible>
         </collapsible>
       </collapsible>`
    );

    for (const [name, level] of [
      ["One", 4],
      ["Two", 5],
      ["Three", 6],
      ["Four", 6]
    ] as const) {
      await expect
        .element(screen.getByRole("heading", { name, level }))
        .toBeVisible();
    }
  });

  it("puts the headings in it under its title, in the order they have", async () => {
    const { screen } = await renderText(
      `<h2>Data</h2>
       <collapsible title="Sources" open="true">
         <h1>Survey</h1><h2>Method</h2>
         <collapsible title="More" open="true"><h3>Notes</h3></collapsible>
       </collapsible>
       <h3>Licence</h3>`
    );

    for (const [name, level] of [
      ["Data", 4],
      ["Sources", 4],
      ["Survey", 5],
      ["Method", 6],
      ["More", 5],
      ["Notes", 6],
      ["Licence", 5]
    ] as const) {
      await expect
        .element(screen.getByRole("heading", { name, level }))
        .toBeVisible();
    }
  });

  it("nests what's in an app's own as it does in ours", async () => {
    const Section = ({ title, children }: CollapsibleProps): ReactElement => (
      <section aria-label={title}>{children}</section>
    );
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider
        components={[
          defineCustomComponent({ ...collapsible, component: Section })
        ]}
      >
        <Html underLevel={3}>
          {'<collapsible title="Sources"><h2>Survey</h2></collapsible>'}
        </Html>
      </CustomComponentsProvider>
    );
    await expect
      .element(screen.getByRole("heading", { name: "Survey", level: 5 }))
      .toBeVisible();
  });

  it("can be an app's own, taking the same attributes", async () => {
    const own = defineCustomComponent({
      ...collapsible,
      component: ({ title, isOpen }) => (
        <mark>
          {title} {isOpen ? "open" : "closed"}
        </mark>
      )
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[own]}>
        <Html underLevel={3}>
          {markdownToUncleanHtml(
            '<collapsible title="About" open="true"></collapsible>'
          )}
        </Html>
      </CustomComponentsProvider>
    );
    await expect
      .element(screen.getByRole("mark"))
      .toHaveTextContent("About open");
  });
});
