import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { page, type Locator } from "vitest/browser";
import { RichTextEditor, type RichTextEditorProps } from "..";

// An editor named by a label beside it, as a form field is
const Labelled = (props: Partial<RichTextEditorProps>): ReactElement => (
  <RichTextEditor aria-labelledby="description" {...props}>
    <RichTextEditor.Label id="description">Description</RichTextEditor.Label>
    <RichTextEditor.Shell>
      <RichTextEditor.Content />
    </RichTextEditor.Shell>
  </RichTextEditor>
);

const textbox = (): Locator =>
  page.getByRole("textbox", { name: "Description" });

describe("RichTextEditor.Label", () => {
  it("names the editor, and puts the caret in it when it's clicked", async () => {
    await render(<Labelled defaultValue="<p>Harbour</p>" />);
    await expect.element(textbox()).not.toHaveFocus();

    await page.getByText("Description").click();

    await expect.element(textbox()).toHaveFocus();
  });

  it("leaves a disabled editor be", async () => {
    await render(<Labelled defaultValue="<p>Harbour</p>" isDisabled />);

    await page.getByText("Description").click();

    await expect.element(textbox()).not.toHaveFocus();
  });
});
