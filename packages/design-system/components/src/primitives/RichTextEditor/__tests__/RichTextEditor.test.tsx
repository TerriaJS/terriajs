import { useState, type ReactElement } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { render } from "vitest-browser-react";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import {
  RichTextEditor,
  type RichTextEditorProps,
  type RichTextEditorValue
} from "..";
import { Separator } from "../../Separator";

const selectAll = "{ControlOrMeta>}a{/ControlOrMeta}";

// The editor as an app puts it together: its toolbar, its text and a
// character count under it
const Editor = (props: Partial<RichTextEditorProps>): ReactElement => (
  <RichTextEditor aria-label="Description" {...props}>
    <RichTextEditor.Shell>
      <RichTextEditor.Toolbar>
        <RichTextEditor.ToolbarGroup aria-label="History">
          <RichTextEditor.ActionButton action="undo" />
          <RichTextEditor.ActionButton action="redo" />
        </RichTextEditor.ToolbarGroup>
        <Separator />
        <RichTextEditor.ToolbarGroup aria-label="Text formats">
          <RichTextEditor.ToggleButton command="bold" />
          <RichTextEditor.ToggleButton command="italic" />
          <RichTextEditor.ToggleButton command="subscript" />
          <RichTextEditor.ToggleButton command="superscript" />
          <RichTextEditor.ToggleButton command="heading-1" />
          <RichTextEditor.ToggleButton command="heading-2" />
          <RichTextEditor.ToggleButton command="bulletList" />
        </RichTextEditor.ToolbarGroup>
        <Separator />
        <RichTextEditor.TextColor />
        <RichTextEditor.HighlightColor />
        <Separator />
        <RichTextEditor.ToolbarGroup aria-label="Alignment buttons">
          <RichTextEditor.ToggleButton command="align-center" />
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.Alignment />
        <Separator />
        <RichTextEditor.ToolbarGroup aria-label="Clear">
          <RichTextEditor.ActionButton action="clearFormatting" />
          <RichTextEditor.ActionButton action="clearContent" />
        </RichTextEditor.ToolbarGroup>
      </RichTextEditor.Toolbar>
      <RichTextEditor.Content />
      <RichTextEditor.Footer>
        <RichTextEditor.CharacterCount />
      </RichTextEditor.Footer>
    </RichTextEditor.Shell>
  </RichTextEditor>
);

// The editor and the HTML it gives back, as a form keeps it
const Form = (props: Partial<RichTextEditorProps>): ReactElement => {
  const [html, setHtml] = useState("");
  return (
    <>
      <Editor
        {...props}
        onValueChange={(value, details) => {
          setHtml(details.html);
          props.onValueChange?.(value, details);
        }}
      />
      <output data-testid="html">{html}</output>
    </>
  );
};

const textbox = (): Locator =>
  page.getByRole("textbox", { name: "Description" });
const html = (): string => page.getByTestId("html").element().textContent;
const button = (name: string): Locator => page.getByRole("button", { name });

describe("RichTextEditor", () => {
  it("is a multiline textbox named by its label, starting from the HTML it's given", async () => {
    await render(<Editor defaultValue="<p>The <strong>bridge</strong></p>" />);

    await expect.element(textbox()).toHaveAttribute("aria-multiline", "true");
    await expect.element(textbox()).toHaveTextContent("The bridge");
    expect(textbox().element().querySelector("strong")?.textContent).toBe(
      "bridge"
    );
  });

  it("starts from the JSON it's given", async () => {
    await render(
      <Editor
        defaultValue={{
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Harbour" }] }
          ]
        }}
      />
    );

    await expect.element(textbox()).toHaveTextContent("Harbour");
  });

  it("shows its placeholder while it's empty, and says so to assistive technology", async () => {
    await render(<Editor placeholder="Tell the story" />);

    await expect
      .element(textbox())
      .toHaveAttribute("aria-placeholder", "Tell the story");
    expect(
      textbox().element().querySelector("[data-placeholder='Tell the story']")
    ).not.toBeNull();
  });

  it("gives back its JSON with its HTML, text and counts as it's edited", async () => {
    const onValueChange =
      vi.fn<NonNullable<RichTextEditorProps["onValueChange"]>>();
    await render(<Form onValueChange={onValueChange} />);

    await textbox().click();
    await userEvent.keyboard("Harbour bridge");

    await expect.poll(html).toBe("<p>Harbour bridge</p>");
    const [value, details] = onValueChange.mock.lastCall ?? [];
    expect(value).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { textAlign: null },
          content: [{ type: "text", text: "Harbour bridge" }]
        }
      ]
    });
    expect(details).toMatchObject({
      html: "<p>Harbour bridge</p>",
      text: "Harbour bridge",
      isEmpty: false,
      characters: 14,
      words: 2
    });
  });

  it("says it's empty, with no HTML, once it's emptied", async () => {
    const onValueChange =
      vi.fn<NonNullable<RichTextEditorProps["onValueChange"]>>();
    await render(
      <Form defaultValue="<p>Harbour</p>" onValueChange={onValueChange} />
    );

    await textbox().click();
    await userEvent.keyboard(`${selectAll}{Backspace}`);

    await expect
      .poll(() => onValueChange.mock.lastCall?.[1])
      .toMatchObject({ html: "", isEmpty: true, characters: 0 });
  });

  it("shows the value it's given while it's controlled", async () => {
    const Controlled = (): ReactElement => {
      const [value, setValue] = useState<RichTextEditorValue>({
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "First" }] }
        ]
      });
      return (
        <>
          <Editor value={value} onValueChange={setValue} />
          <button
            type="button"
            onClick={() => {
              setValue({
                type: "doc",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Second" }]
                  }
                ]
              });
            }}
          >
            Replace
          </button>
        </>
      );
    };
    await render(<Controlled />);

    await page.getByRole("button", { name: "Replace" }).click();

    await expect.element(textbox()).toHaveTextContent("Second");
  });

  it("toggles a format on the selected text, and shows which formats it has", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);
    await expect
      .element(button("Bold"))
      .toHaveAttribute("aria-pressed", "false");

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Bold").click();

    await expect.poll(html).toBe("<p><strong>Harbour</strong></p>");
    await expect
      .element(button("Bold"))
      .toHaveAttribute("aria-pressed", "true");
  });

  it.each([
    ["Subscript", "<p>H<sub>2</sub>O</p>"],
    ["Superscript", "<p>H<sup>2</sup>O</p>"]
  ])("makes the selected text %s", async (name, expected) => {
    await render(<Form defaultValue="<p>H2O</p>" />);

    // The 2, selected from the end, past the O
    await textbox().click();
    await userEvent.keyboard("{End}{ArrowLeft}{Shift>}{ArrowLeft}{/Shift}");
    await button(name).click();

    await expect.poll(html).toBe(expected);
  });

  it("makes subscript superscript, as text can't be both", async () => {
    await render(<Form defaultValue="<p>H<sub>2</sub>O</p>" />);

    await textbox().click();
    await userEvent.keyboard("{End}{ArrowLeft}{Shift>}{ArrowLeft}{/Shift}");
    await button("Superscript").click();

    await expect.poll(html).toBe("<p>H<sup>2</sup>O</p>");
    await expect
      .element(button("Subscript"))
      .toHaveAttribute("aria-pressed", "false");
  });

  it.each([
    ["Heading 1", "<h1>Harbour</h1>"],
    ["Heading 2", "<h2>Harbour</h2>"],
    ["Bulleted list", "<ul><li><p>Harbour</p></li></ul>"]
  ])("makes the paragraph a %s", async (name, expected) => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button(name).click();

    await expect.poll(html).toBe(expected);
  });

  it("colours the selected text from its swatches, and takes the colour off", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Text color").click();
    await page
      .getByRole("listbox", { name: "Text color" })
      .getByRole("option")
      .nth(2)
      .click();

    await expect
      .poll(html)
      .toMatch(/^<p><span style="color: [^"]+">Harbour<\/span><\/p>$/);

    await button("Text color").click();
    await expect
      .element(button("Default"))
      .toHaveAttribute("aria-pressed", "false");
    await button("Default").click();

    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("opens its colours at a size that doesn't change as they're placed", async () => {
    // The browser's report of a size observer resizing what it observes
    const loops: string[] = [];
    const onError = (event: ErrorEvent): void => {
      if (event.message.includes("ResizeObserver loop")) {
        loops.push(event.message);
      }
    };
    window.addEventListener("error", onError);
    onTestFinished(() => {
      window.removeEventListener("error", onError);
    });
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Text color").click();
    await expect
      .element(page.getByRole("listbox", { name: "Text color" }))
      .toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(loops).toEqual([]);
  });

  it("shows the default colour pressed, and no swatch picked, while the text has its default colour", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Text color").click();

    const swatches = page
      .getByRole("listbox", { name: "Text color" })
      .getByRole("option");
    await expect.element(swatches.first()).toBeInTheDocument();
    for (const swatch of swatches.elements()) {
      expect(swatch.getAttribute("aria-selected")).toBe("false");
    }
    await expect
      .element(button("Default"))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("sets its default apart from its swatches", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await button("Text color").click();

    await expect
      .element(page.getByRole("dialog").getByRole("separator"))
      .toHaveAttribute("aria-orientation", "vertical");
  });

  it("highlights the selected text from its swatches, and takes the highlight off", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Highlight color").click();
    await expect
      .element(button("None"))
      .toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("listbox", { name: "Highlight color" })
      .getByRole("option")
      .first()
      .click();

    await expect
      .poll(html)
      .toMatch(
        /^<p><mark data-color="[^"]+" style="background-color: [^";]+; color: inherit;">Harbour<\/mark><\/p>$/
      );

    await button("Highlight color").click();
    await button("None").click();

    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("offers the colours it's given", async () => {
    await render(
      <RichTextEditor aria-label="Description" defaultValue="<p>Harbour</p>">
        <RichTextEditor.Shell>
          <RichTextEditor.Toolbar>
            <RichTextEditor.TextColor colors={["#ff0000", "#0000ff"]} />
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
        </RichTextEditor.Shell>
      </RichTextEditor>
    );

    await button("Text color").click();

    expect(
      page
        .getByRole("listbox", { name: "Text color" })
        .getByRole("option")
        .elements()
    ).toHaveLength(2);
  });

  it("aligns the paragraph from its button, and back again", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Align center").click();

    await expect.poll(html).toBe('<p style="text-align: center;">Harbour</p>');
    await expect
      .element(button("Align center"))
      .toHaveAttribute("aria-pressed", "true");
    await button("Align center").click();
    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("aligns the paragraph from its alignment menu, which shows its alignment", async () => {
    await render(<Form defaultValue="<h2>Harbour</h2>" />);

    await textbox().getByText("Harbour").click();
    await button("Alignment").click();
    await expect
      .element(page.getByRole("menuitemradio", { name: "Align left" }))
      .toHaveAttribute("aria-checked", "true");
    await page.getByRole("menuitemradio", { name: "Align right" }).click();

    await expect.poll(html).toBe('<h2 style="text-align: right;">Harbour</h2>');
    await button("Alignment").click();
    await expect
      .element(page.getByRole("menuitemradio", { name: "Align right" }))
      .toHaveAttribute("aria-checked", "true");
  });

  it("undoes and redoes, each only when there's something to", async () => {
    await render(<Form />);
    await expect.element(button("Undo")).toBeDisabled();
    await expect.element(button("Redo")).toBeDisabled();

    await textbox().click();
    await userEvent.keyboard("Harbour");
    await expect.poll(html).toBe("<p>Harbour</p>");
    await button("Undo").click();
    await expect.poll(html).toBe("");
    await expect.element(button("Redo")).toBeEnabled();
    await button("Redo").click();

    await expect.poll(html).toBe("<p>Harbour</p>");
  });

  it("clears the selected text's formatting and style", async () => {
    await render(
      <Form defaultValue="<h2><strong>The</strong> <em>bridge</em></h2>" />
    );

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Clear formatting").click();

    await expect.poll(html).toBe("<p>The bridge</p>");
  });

  it("takes no Tiptap options its props set, which would replace them", () => {
    const options = (
      given: NonNullable<RichTextEditorProps["editorOptions"]>
    ): unknown => given;
    const owned = [
      // @ts-expect-error -- onValueChange gives its changes
      options({ onUpdate: () => undefined }),
      // @ts-expect-error -- its label and description are its props
      options({ editorProps: {} }),
      // @ts-expect-error -- extensions adds to its own
      options({ extensions: [] }),
      // @ts-expect-error -- value or defaultValue
      options({ content: "" }),
      // @ts-expect-error -- isDisabled and isReadOnly
      options({ editable: false })
    ];

    expect(owned).toHaveLength(5);
  });

  it("clears everything in it", async () => {
    await render(<Form defaultValue="<p>Harbour</p><p>Bridge</p>" />);

    await button("Clear content").click();

    await expect.element(textbox()).toHaveTextContent("");
  });

  it("is one tab stop in its toolbar, with arrow keys between the controls", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await expect
      .element(page.getByRole("toolbar", { name: "Formatting" }))
      .toBeInTheDocument();
    // Back from the text, into its last control
    await textbox().click();
    await userEvent.tab({ shift: true });
    await expect.element(button("Clear content")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");

    await expect.element(button("Clear formatting")).toHaveFocus();
  });

  it("names each control in a tooltip", async () => {
    await render(<Editor defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.tab({ shift: true });

    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent("Clear content");
  });

  it("runs a command button's own command, pressed while it says it's active", async () => {
    const onCommand = vi.fn();
    await render(
      <RichTextEditor aria-label="Description" defaultValue="<p>Harbour</p>">
        <RichTextEditor.Shell>
          <RichTextEditor.Toolbar>
            <RichTextEditor.CommandButton
              aria-label="Shout"
              isActive={(editor) => editor.isActive("bold")}
              onCommand={(editor) => {
                onCommand();
                editor.chain().focus().selectAll().toggleBold().run();
              }}
            >
              !
            </RichTextEditor.CommandButton>
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
        </RichTextEditor.Shell>
      </RichTextEditor>
    );

    await button("Shout").click();

    expect(onCommand).toHaveBeenCalledOnce();
    await expect
      .element(button("Shout"))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("disables a command button while it says it can't run", async () => {
    await render(
      <RichTextEditor aria-label="Description">
        <RichTextEditor.Shell>
          <RichTextEditor.Toolbar>
            <RichTextEditor.CommandButton
              aria-label="Shout"
              isDisabled={(editor) => editor.isEmpty}
              onCommand={() => undefined}
            >
              !
            </RichTextEditor.CommandButton>
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
        </RichTextEditor.Shell>
      </RichTextEditor>
    );

    await expect.element(button("Shout")).toBeDisabled();
    await textbox().click();
    await userEvent.keyboard("Harbour");

    await expect.element(button("Shout")).toBeEnabled();
  });

  it("can't be edited or focused while it's disabled, nor its toolbar used", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" isDisabled />);

    await expect.element(textbox()).toHaveAttribute("aria-disabled", "true");
    await expect.element(textbox()).toHaveAttribute("contenteditable", "false");
    await expect.element(button("Bold")).toBeDisabled();
    await expect.element(button("Text color")).toBeDisabled();
    await expect.element(button("Alignment")).toBeDisabled();
    await expect.element(button("Highlight color")).toBeDisabled();
  });

  it("can be read and focused but not edited while it's read only", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" isReadOnly />);

    await expect.element(textbox()).toHaveAttribute("aria-readonly", "true");
    await expect.element(textbox()).toHaveAttribute("tabindex", "0");
    await textbox().click();
    await userEvent.keyboard("Bridge");

    await expect.element(textbox()).toHaveTextContent("Harbour");
    await expect.element(button("Bold")).toBeDisabled();
  });

  it("counts its characters, and words when asked", async () => {
    await render(
      <RichTextEditor
        aria-label="Description"
        defaultValue="<p>Harbour bridge</p>"
      >
        <RichTextEditor.Shell>
          <RichTextEditor.Content />
          <RichTextEditor.Footer>
            <RichTextEditor.CharacterCount showWords />
          </RichTextEditor.Footer>
        </RichTextEditor.Shell>
      </RichTextEditor>
    );

    await expect
      .element(page.getByText("14 characters, 2 words"))
      .toBeInTheDocument();
  });

  it("stops at its maximum length, counting towards it", async () => {
    await render(<Form maxLength={5} />);

    await textbox().click();
    await userEvent.keyboard("Harbour");

    await expect.poll(html).toBe("<p>Harbo</p>");
    await expect.element(page.getByText("5 / 5")).toBeInTheDocument();
  });

  it("scrolls its text, not the page, once it's long, under its toolbar", async () => {
    const long = Array.from(
      { length: 60 },
      (_, i) => `<p>Line ${String(i)}</p>`
    );
    const screen = await render(<Editor defaultValue={long.join("")} />);
    const content = screen.container.querySelector<HTMLElement>(
      '[data-tds="rich-text-editor-content"]'
    );

    if (!content) throw new Error("content not rendered");
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    expect(content.clientHeight).toBeLessThan(window.innerHeight);
  });

  it("rings its shell, as a field, while its text has focus", async () => {
    const screen = await render(<Editor />);
    const shell = screen.container.querySelector(
      '[data-tds="rich-text-editor-shell"]'
    );

    await textbox().click();

    await expect
      .poll(() => shell?.hasAttribute("data-focus-within"))
      .toBe(true);
  });
});
