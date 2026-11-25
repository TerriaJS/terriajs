import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { snap } from "../../../visual";
import { RichTextEditor, type RichTextEditorProps } from "..";
import { Separator } from "../../Separator";
import { Surface } from "../../Surface";
import "./rich-text-editor.visual.css";

const sample =
  '<h1>Harbour walk</h1><h2>The quay</h2><p>From the <a href="https://example.com/quay">quay</a>, the <strong>pier</strong> to the <span style="color: #E03E2D">red</span> <em>lighthouse</em>, <mark data-color="#FEF08A" style="background-color: #FEF08A">marked</mark>, with <code>code</code>.</p><blockquote><p>Bring a coat.</p></blockquote><ul><li><p>Ferry wharf</p></li><li><p>Customs house</p></li></ul><pre><code>start: 151.2093</code></pre>';

const editor = (
  props: Partial<RichTextEditorProps> & {
    variant?: "primary" | "secondary";
  } = {}
): ReactElement => {
  const { variant, ...rest } = props;
  return (
    <div className="rich-text-editor-visual">
      <RichTextEditor aria-label="Description" {...rest}>
        <RichTextEditor.Shell variant={variant}>
          <RichTextEditor.Toolbar>
            <RichTextEditor.ToolbarGroup aria-label="History">
              <RichTextEditor.ActionButton action="undo" />
              <RichTextEditor.ActionButton action="redo" />
            </RichTextEditor.ToolbarGroup>
            <Separator />
            <RichTextEditor.ToolbarGroup aria-label="Text formats">
              <RichTextEditor.ToggleButton command="bold" />
              <RichTextEditor.ToggleButton command="italic" />
              <RichTextEditor.ToggleButton command="underline" />
              <RichTextEditor.ToggleButton command="code" />
            </RichTextEditor.ToolbarGroup>
            <RichTextEditor.TextColor />
            <RichTextEditor.HighlightColor />
            <RichTextEditor.Link />
            <RichTextEditor.Table />
            <RichTextEditor.Image />
            <RichTextEditor.Alignment />
            <Separator />
            <RichTextEditor.ToolbarGroup aria-label="Blocks">
              <RichTextEditor.ToggleButton command="heading-1" />
              <RichTextEditor.ToggleButton command="heading-2" />
              <RichTextEditor.ToggleButton command="blockquote" />
              <RichTextEditor.ToggleButton command="bulletList" />
            </RichTextEditor.ToolbarGroup>
            <Separator />
            <RichTextEditor.ToolbarGroup aria-label="Clear">
              <RichTextEditor.ActionButton action="clearFormatting" />
              <RichTextEditor.ActionButton action="clearContent" />
            </RichTextEditor.ToolbarGroup>
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
          <RichTextEditor.LinkMenu />
          <RichTextEditor.TableMenu />
          <RichTextEditor.ImageMenu />
          <RichTextEditor.Footer>
            <RichTextEditor.CharacterCount showWords />
          </RichTextEditor.Footer>
        </RichTextEditor.Shell>
      </RichTextEditor>
    </div>
  );
};

describe("RichTextEditor", () => {
  it("default", async () => {
    await render(editor({ defaultValue: sample }));
    await snap();
  });

  it("placeholder", async () => {
    await render(editor({ placeholder: "Start writing…" }));
    await snap();
  });

  // The heading is the selection, so its button shows pressed
  it("focused, with a format on", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("Harbour walk").click();
    await userEvent.keyboard("{Home}");
    await snap();
  });

  // Each alignment with its icon, the current one checked at the end
  it("alignment menu", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("Harbour walk").click();
    await page.getByRole("button", { name: "Alignment" }).click();
    await snap();
  });

  // The swatches, then no colour, struck through
  it("text color", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("Harbour walk").click();
    await page.getByRole("button", { name: "Text color" }).click();
    await snap();
  });

  it("highlight color", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("Harbour walk").click();
    await page.getByRole("button", { name: "Highlight color" }).click();
    await snap();
  });

  it("link form", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("lighthouse").click();
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await snap();
  });

  // The caret in a link: its address and what can be done with it
  it("link menu", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByRole("link", { name: "quay" }).click();
    await snap();
  });

  // The caret in a cell: the table's rows, columns and header row
  it("table menu", async () => {
    await render(
      editor({
        defaultValue:
          "<table><tbody><tr><th><p>Stop</p></th><th><p>Minutes</p></th></tr><tr><td><p>Ferry wharf</p></td><td><p>0</p></td></tr><tr><td><p>Customs house</p></td><td><p>12</p></td></tr></tbody></table>"
      })
    );
    await page.getByText("Ferry wharf").click();
    await snap();
  });

  // A captioned image, selected: its corners to resize it by, and its menu
  it("image", async () => {
    await render(
      editor({
        defaultValue: `<p>Harbour walk</p><figure><img src="${new URL("./harbour.svg", import.meta.url).href}" alt="The harbour" width="200" height="100"><figcaption>The harbour from the quay</figcaption></figure>`
      })
    );
    await page.getByRole("img", { name: "The harbour" }).click();
    await expect
      .element(page.getByRole("toolbar", { name: "Image options" }))
      .toBeVisible();
    await snap();
  });

  // A table two rows by three columns, drawn on the grid
  it("table size", async () => {
    await render(editor({ defaultValue: sample }));
    await page.getByText("Harbour walk").click();
    await page.getByRole("button", { name: "Table", exact: true }).click();
    await page.getByRole("gridcell", { name: "2 rows, 3 columns" }).hover();
    await snap();
  });

  it("secondary, on a surface", async () => {
    await render(
      <Surface className="tds-p-lg">
        {editor({ defaultValue: sample, variant: "secondary" })}
      </Surface>
    );
    await snap();
  });

  it("disabled", async () => {
    await render(editor({ defaultValue: sample, isDisabled: true }));
    await snap();
  });
});
