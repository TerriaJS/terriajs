import { DotsIcon } from "@terria/design-system-icons";
import { useState, type ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import {
  RichTextEditor,
  type HeadingLevel,
  type RichTextEditorProps
} from "..";

const selectAll = "{ControlOrMeta>}a{/ControlOrMeta}";

// An editor whose toolbar puts its styles and less used formats in menus,
// and the HTML it gives back
const Form = (
  props: Partial<RichTextEditorProps> & {
    headings?: readonly HeadingLevel[];
  }
): ReactElement => {
  const { headings, ...editorProps } = props;
  const [html, setHtml] = useState("");
  return (
    <>
      <RichTextEditor
        aria-label="Description"
        {...editorProps}
        onValueChange={(_, details) => {
          setHtml(details.html);
        }}
      >
        <RichTextEditor.Shell>
          <RichTextEditor.Toolbar>
            <RichTextEditor.TextStyle headings={headings} />
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.CommandMenu
              aria-label="More formatting"
              icon={<DotsIcon size="sm" />}
              items={["underline", "strike", "clearFormatting"]}
            />
            <RichTextEditor.Image />
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
        </RichTextEditor.Shell>
      </RichTextEditor>
      <output data-testid="html">{html}</output>
    </>
  );
};

const html = (): string => page.getByTestId("html").element().textContent;
const textbox = (): Locator =>
  page.getByRole("textbox", { name: "Description" });
const button = (name: string | RegExp): Locator =>
  page.getByRole("button", { name });
const item = (name: string): Locator =>
  page.getByRole("menuitemradio", { name });

describe("RichTextEditor.TextStyle", () => {
  it("names the paragraph's style on its button", async () => {
    await render(<Form defaultValue="<h2>Harbour</h2><p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await expect.element(button("Text style: Paragraph")).toBeVisible();

    await textbox().getByText("Harbour").click();
    await expect.element(button("Text style: Heading 2")).toBeVisible();
  });

  it("turns the paragraph into the style picked, a list's too", async () => {
    await render(<Form defaultValue="<ul><li><p>Harbour</p></li></ul>" />);

    await textbox().getByText("Harbour").click();
    await expect.element(button("Text style: Bulleted list")).toBeVisible();
    await button(/^Text style/).click();
    await expect
      .element(item("Bulleted list"))
      .toHaveAttribute("aria-checked", "true");
    await item("Heading 3").click();

    await expect.poll(html).toBe("<h3>Harbour</h3>");
    await button(/^Text style/).click();
    await item("Paragraph").click();
    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("offers only the headings it's given", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" headings={[2, 3, 4]} />);

    await textbox().getByText("Harbour").click();
    await button(/^Text style/).click();

    await expect.element(item("Heading 2")).toBeVisible();
    await expect.element(item("Heading 4")).toBeVisible();
    expect(item("Heading 1").elements()).toHaveLength(0);
  });

  it("offers headings 5 and 6 when it's given them", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" headings={[4, 5, 6]} />);

    await textbox().getByText("Harbour").click();
    await button(/^Text style/).click();
    await expect.element(item("Heading 5")).toBeVisible();
    await item("Heading 6").click();

    await expect.poll(html).toBe("<h6>Harbour</h6>");
    await expect.element(button("Text style: Heading 6")).toBeVisible();
  });

  it("is disabled where styles don't apply, as on a selected image", async () => {
    await render(
      <Form defaultValue='<p>Harbour</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Quay">' />
    );

    await textbox().getByRole("img", { name: "Quay" }).click();

    await expect.element(button(/^Text style/)).toBeDisabled();
  });
});

describe("RichTextEditor.CommandMenu", () => {
  it("formats the selection from its menu, ticking the formats it has", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("More formatting").click();
    await page.getByRole("menuitemcheckbox", { name: "Underline" }).click();

    await expect.poll(html).toBe("<p><u>Harbour</u></p>");
    await button("More formatting").click();
    await expect
      .element(page.getByRole("menuitemcheckbox", { name: "Underline" }))
      .toHaveAttribute("aria-checked", "true");
    await expect
      .element(page.getByRole("menuitemcheckbox", { name: "Strikethrough" }))
      .toHaveAttribute("aria-checked", "false");
  });

  it("runs its actions, which have nothing to tick", async () => {
    await render(<Form defaultValue="<p><strong>Harbour</strong></p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("More formatting").click();
    await page.getByRole("menuitem", { name: "Clear formatting" }).click();

    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("disables what doesn't apply to the selection", async () => {
    await render(
      <Form defaultValue='<p>Harbour</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Quay">' />
    );

    await textbox().getByRole("img", { name: "Quay" }).click();

    await expect.element(button("More formatting")).toBeDisabled();
  });
});
