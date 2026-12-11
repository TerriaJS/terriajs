import { useState, type ReactElement } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { render } from "vitest-browser-react";
import type { Locator } from "vitest/browser";
import { commands, page, userEvent } from "vitest/browser";
import {
  RichTextEditor,
  type RichTextEditorProps,
  type RichTextEditorValue,
  type VideoProvider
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
        <RichTextEditor.Link />
        <RichTextEditor.Table />
        <RichTextEditor.Image />
        <RichTextEditor.Video />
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
      <RichTextEditor.LinkMenu />
      <RichTextEditor.TableMenu />
      <RichTextEditor.ImageMenu />
      <RichTextEditor.VideoMenu />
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

// The caret put before a link's first letter, by a click at its start
const clickStartOf = async (link: Locator): Promise<void> => {
  const { height } = link.element().getBoundingClientRect();
  await link.click({ position: { x: 1, y: height / 2 } });
};

const textbox = (): Locator =>
  page.getByRole("textbox", { name: "Description" });
const html = (): string => page.getByTestId("html").element().textContent;
// Exactly so: Link isn't Edit link, Copy link or Unlink
// An image the test browser can load, served beside the tests
const IMAGE = new URL("./harbour.svg", import.meta.url).href;
// The image's caption, written in the editor as its text
const caption = (): HTMLElement => {
  const element = textbox().element().querySelector<HTMLElement>("figcaption");
  if (!element) throw new Error("No caption");
  return element;
};
const placeholderOf = (element: Element): string =>
  getComputedStyle(element, "::before").content;
const images = (): HTMLImageElement[] => [
  ...textbox().element().querySelectorAll("img")
];

const videos = (): HTMLIFrameElement[] => [
  ...textbox().element().querySelectorAll("iframe")
];

// A table of a header row, A and B, over 1 and 2
const TABLE =
  "<table><tbody><tr><th><p>A</p></th><th><p>B</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>";
const rows = (): HTMLTableRowElement[] => [
  ...textbox().element().querySelectorAll("tr")
];
const cellsOf = (row: number): HTMLTableCellElement[] => [
  ...(rows()[row]?.querySelectorAll<HTMLTableCellElement>("th, td") ?? [])
];
const button = (name: string): Locator =>
  page.getByRole("button", { name, exact: true });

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

  it("shows a placeholder it's given later", async () => {
    const { rerender } = await render(<Editor placeholder="Tell the story" />);

    await rerender(<Editor placeholder="Describe the walk" />);

    await expect
      .poll(() =>
        textbox()
          .element()
          .querySelector("[data-placeholder='Describe the walk']")
      )
      .not.toBeNull();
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

  it("links the selected text, which it offers as the link's text", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Link").click();
    await expect
      .element(page.getByRole("textbox", { name: "Text" }))
      .toHaveValue("Harbour");
    await expect.element(button("Apply")).toBeDisabled();
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com/harbour");
    await userEvent.keyboard("{Enter}");

    await expect
      .poll(html)
      .toBe(
        '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com/harbour">Harbour</a></p>'
      );
  });

  it("links the selected text without the spaces around it, keeping its marks", async () => {
    await render(<Form defaultValue="<p><strong>Harbour</strong> walk</p>" />);

    // As double-clicking a word selects it, on Windows, with the space after
    await textbox().getByText("Harbour").click();
    await userEvent.keyboard("{ArrowLeft}".repeat(8));
    await userEvent.keyboard(`{Shift>}${"{ArrowRight}".repeat(8)}{/Shift}`);
    await button("Link").click();
    await expect
      .element(page.getByRole("textbox", { name: "Text" }))
      .toHaveValue("Harbour ");
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com/harbour");
    await button("Apply").click();

    await expect
      .poll(html)
      .toBe(
        '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com/harbour"><strong>Harbour</strong></a> walk</p>'
      );
  });

  it("writes a link with the text it's given", async () => {
    await render(<Form defaultValue="<p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await userEvent.keyboard("{End} ");
    await button("Link").click();
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com/harbour");
    await page.getByRole("textbox", { name: "Text" }).fill("the harbour");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain('href="https://example.com/harbour">the harbour</a>');
  });

  it("writes a link as its address when it's given no text", async () => {
    await render(<Form defaultValue="<p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await userEvent.keyboard("{End} ");
    await button("Link").click();
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain('href="https://example.com">https://example.com</a>');
  });

  it.each([
    "javascript:alert(1)",
    " JaVa\tScRiPt:alert(1)",
    "data:text/html,hi"
  ])("doesn't link to %s", async (href) => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Link").click();
    await page.getByRole("textbox", { name: "URL" }).fill(href);

    await expect.element(button("Apply")).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    expect(textbox().element().querySelector("a")).toBeNull();
  });

  it("links to a path on its own site", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().click();
    await userEvent.keyboard(selectAll);
    await button("Link").click();
    await page.getByRole("textbox", { name: "URL" }).fill("/walks");
    await button("Apply").click();

    await expect.poll(html).toContain('href="/walks"');
  });

  it("shows no link to an address it doesn't link to, given as content", async () => {
    await render(
      <Form
        defaultValue={{
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Harbour",
                  marks: [
                    { type: "link", attrs: { href: "javascript:alert(1)" } }
                  ]
                }
              ]
            }
          ]
        }}
      />
    );

    await textbox().getByText("Harbour").click();

    await expect
      .element(page.getByRole("toolbar", { name: "Link options" }))
      .toBeVisible();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it("doesn't follow its text with a link's address to one it doesn't link to", async () => {
    await render(
      <Form defaultValue='<p><a href="https://alert">https://alert</a> walk</p>' />
    );

    // https:// turned into javascript: in the link's own text
    await clickStartOf(textbox().getByRole("link"));
    await userEvent.keyboard(
      "{Shift>}" + "{ArrowRight}".repeat("https".length) + "{/Shift}javascript"
    );

    await expect.poll(html).toContain("javascript://alert");
    expect(html()).not.toContain('href="javascript:');
    // Nor in the link's menu, shown while the caret's in it
    await expect
      .element(page.getByRole("toolbar", { name: "Link options" }))
      .toBeVisible();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it("shows a link's address and what can be done with it while the caret's in it, without opening it", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();

    const menu = page.getByRole("toolbar", { name: "Link options" });
    await expect
      .element(menu.getByRole("link", { name: "https://example.com/harbour" }))
      .toHaveAttribute("target", "_blank");
    await expect
      .element(menu.getByRole("button", { name: "Edit link" }))
      .toBeVisible();
    await expect
      .element(menu.getByRole("button", { name: "Copy link" }))
      .toBeVisible();
    await expect
      .element(menu.getByRole("button", { name: "Unlink" }))
      .toBeVisible();
    await expect.element(textbox()).toBeInTheDocument();
  });

  it("opens a link in a new tab it goes to on Cmd- or Ctrl-click, as it's edited", async () => {
    // A link clicked without the modifier keys, so the tab opens in front
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    onTestFinished(() => {
      click.mockRestore();
    });
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox()
      .getByRole("link", { name: "Harbour" })
      .click({ modifiers: ["ControlOrMeta"] });

    // Once the click's handled, so the browser has no modifier keys to apply
    await expect.poll(() => click.mock.calls.length).toBe(1);
    const opened: unknown = click.mock.contexts[0];
    if (!(opened instanceof HTMLAnchorElement))
      throw new Error("No link clicked");
    expect(opened.href).toBe("https://example.com/harbour");
    expect(opened.target).toBe("_blank");
    expect(opened.rel).toBe("noopener noreferrer");
  });

  it("doesn't open a link on a plain click", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    onTestFinished(() => {
      click.mockRestore();
    });
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox().getByRole("link", { name: "Harbour" }).click();

    await expect.element(button("Edit link")).toBeVisible();
    expect(click).not.toHaveBeenCalled();
  });

  it("keeps a link's menu by its link while the text scrolls, out of view with it", async () => {
    const lines = Array.from(
      { length: 40 },
      (_, i) => `<p>Line ${String(i)}</p>`
    );
    lines.splice(
      6,
      0,
      '<p>See <a href="https://example.com/harbour">Harbour</a></p>'
    );
    const screen = await render(<Form defaultValue={lines.join("")} />);
    const content = screen.container.querySelector<HTMLElement>(
      '[data-tds="rich-text-editor-content"]'
    );
    if (!content) throw new Error("No content");
    const link = textbox().getByRole("link", { name: "Harbour" });
    await link.click();
    const menu = page.getByRole("toolbar", { name: "Link options" });
    await expect.element(menu).toBeVisible();
    const gap = (): number =>
      Math.round(
        menu.element().getBoundingClientRect().top -
          link.element().getBoundingClientRect().bottom
      );
    const before = gap();

    // By it at every step of the scroll, not once the scrolling stops
    for (const top of [10, 20, 30, 40]) {
      content.scrollTop = top;
      expect(gap()).toBe(before);
    }

    // Out of the text's view, with its link
    content.scrollTop = content.scrollHeight;
    expect(menu.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
      content.getBoundingClientRect().top
    );
  });

  it("edits a link's address and text from its menu", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/old">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();
    await button("Edit link").click();
    const address = page.getByRole("textbox", { name: "URL" });
    await expect.element(address).toHaveValue("https://example.com/old");
    await expect
      .element(page.getByRole("textbox", { name: "Text" }))
      .toHaveValue("Harbour");
    await address.fill("https://example.com/new");
    await page.getByRole("textbox", { name: "Text" }).fill("Bridge");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain('href="https://example.com/new">Bridge</a>');
    await expect.poll(html).not.toContain("Harbour");
  });

  it("renames a link that's its own address when its address changes", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/old">https://example.com/old</a></p>' />
    );

    await textbox().getByText("https://example.com/old").click();
    await button("Edit link").click();
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com/new");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain('href="https://example.com/new">https://example.com/new</a>');
  });

  it("names a link that's its own address, keeping its address", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://test.com">https://test.com</a></p>' />
    );

    await textbox().getByText("https://test.com").click();
    await button("Edit link").click();
    await page.getByRole("textbox", { name: "Text" }).fill("test");
    await button("Apply").click();

    await expect.poll(html).toContain('href="https://test.com">test</a>');
  });

  it("stops editing a link on Escape, back to its menu", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();
    await button("Edit link").click();
    await expect
      .element(page.getByRole("textbox", { name: "URL" }))
      .toHaveFocus();
    await userEvent.keyboard("{Escape}");

    await expect
      .element(page.getByRole("textbox", { name: "URL" }))
      .not.toBeInTheDocument();
    await expect.element(button("Edit link")).toBeVisible();
    // Unchanged: the link, as it was
    await expect
      .element(textbox().getByRole("link", { name: "Harbour" }))
      .toHaveAttribute("href", "https://example.com/harbour");
  });

  it("keeps a link's own name when its address changes", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/old">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();
    await button("Edit link").click();
    await page
      .getByRole("textbox", { name: "URL" })
      .fill("https://example.com/new");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain('href="https://example.com/new">Harbour</a>');
  });

  it("follows its text with a link's address while the link is its own address", async () => {
    await render(
      <Form defaultValue='<p><a href="https://test.c1m">https://test.c1m</a> walk</p>' />
    );

    // The 1 in .c1m, deleted, and an o typed in its place
    await clickStartOf(textbox().getByRole("link"));
    await userEvent.keyboard("{ArrowRight}".repeat("https://test.c".length));
    await userEvent.keyboard("{Delete}o");

    await expect
      .poll(html)
      .toContain('href="https://test.com">https://test.com</a>');
  });

  it("keeps the protocol an address without one was linked with, as its text is edited", async () => {
    await render(
      <Form defaultValue='<p><a href="http://test.c1m">test.c1m</a> walk</p>' />
    );

    await clickStartOf(textbox().getByRole("link"));
    await userEvent.keyboard("{ArrowRight}".repeat("test.c".length));
    await userEvent.keyboard("{Delete}o");

    await expect.poll(html).toContain('href="http://test.com">test.com</a>');
  });

  it("keeps a named link's address as its name is edited", async () => {
    await render(
      <Form defaultValue='<p><a href="https://example.com/quay">Quay</a> walk</p>' />
    );

    await clickStartOf(textbox().getByRole("link"));
    await userEvent.keyboard("{ArrowRight}{ArrowRight}x");

    await expect
      .poll(html)
      .toContain('href="https://example.com/quay">Quxay</a>');
  });

  it("takes the link off from its menu, keeping its text", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();
    await button("Unlink").click();

    await expect.poll(html).toBe("<p>See Harbour</p>");
  });

  it("copies a link's address from its menu, and says so", async () => {
    await render(
      <Form defaultValue='<p>See <a href="https://example.com/harbour">Harbour</a></p>' />
    );

    await textbox().getByText("Harbour").click();
    await button("Copy link").click();

    await expect.element(button("Copied")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      "https://example.com/harbour"
    );
  });

  it("inserts a table with a header row", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Table").click();
    await page.getByRole("gridcell", { name: "3 rows, 3 columns" }).click();

    await expect.poll(() => rows().length).toBe(3);
    expect(cellsOf(0).map((cell) => cell.tagName)).toEqual(["TH", "TH", "TH"]);
    expect(cellsOf(1).map((cell) => cell.tagName)).toEqual(["TD", "TD", "TD"]);
  });

  it("insets a table's size grid in its popover as the editor's forms are", async () => {
    await render(<Form defaultValue="<p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await button("Table").click();
    const inset = (): { start: number; top: number } => {
      const grid = page.getByRole("grid").element();
      const dialog = grid.closest('[data-tds="popover-dialog"]');
      if (!dialog) throw new Error("No popover");
      const gridBox = grid.getBoundingClientRect();
      const box = dialog.getBoundingClientRect();
      return {
        start: Math.round(gridBox.left - box.left),
        top: Math.round(gridBox.top - box.top)
      };
    };

    // Once it's opened: it grows in to its size
    await expect.poll(inset).toEqual({ start: 12, top: 12 });
  });

  it("draws a table's size on its grid, and inserts a table that size", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Table").click();
    await page.getByRole("gridcell", { name: "2 rows, 4 columns" }).hover();
    await expect.element(page.getByText("2 rows, 4 columns")).toBeVisible();
    await page.getByRole("gridcell", { name: "2 rows, 4 columns" }).click();

    await expect.poll(() => rows().length).toBe(2);
    expect(cellsOf(0)).toHaveLength(4);
    expect(cellsOf(0).map((cell) => cell.tagName)).toEqual([
      "TH",
      "TH",
      "TH",
      "TH"
    ]);
  });

  it("draws a table's size with the arrow keys, and inserts it with Enter", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Table").click();
    await expect
      .element(page.getByRole("gridcell", { name: "1 row, 1 column" }))
      .toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    await expect.element(page.getByText("2 rows, 3 columns")).toBeVisible();
    await userEvent.keyboard("{Enter}");

    await expect.poll(() => rows().length).toBe(2);
    expect(cellsOf(1)).toHaveLength(3);
  });

  it("shows what can be done with a table while the caret's in it", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();

    const menu = page.getByRole("toolbar", { name: "Table options" });
    for (const name of [
      "Add row above",
      "Add row below",
      "Add column before",
      "Add column after",
      "Delete row",
      "Delete column",
      "Header row",
      "Delete table"
    ]) {
      await expect
        .element(menu.getByRole("button", { name, exact: true }))
        .toBeVisible();
    }
  });

  it("adds rows and columns beside the caret's cell", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();
    await button("Add row below").click();
    await expect.poll(() => rows().length).toBe(3);
    await button("Add row above").click();
    await expect.poll(() => rows().length).toBe(4);
    await button("Add column after").click();
    await expect.poll(() => cellsOf(0).length).toBe(3);
    await button("Add column before").click();

    await expect.poll(() => cellsOf(0).length).toBe(4);
  });

  it("adds no row above a header row, only above the rows under it", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("A").click();
    await expect.element(button("Add row above")).toBeDisabled();
    await expect.element(button("Add row below")).toBeEnabled();
    await textbox().getByText("1").click();
    await expect.element(button("Add row above")).toBeEnabled();

    // Without a header row, its first row is like any other
    await button("Header row").click();
    await textbox().getByText("A").click();
    await expect.element(button("Add row above")).toBeEnabled();
  });

  it("can't delete a table's only row or column", async () => {
    await render(
      <Form defaultValue="<table><tbody><tr><td><p>1</p></td></tr></tbody></table>" />
    );

    await textbox().getByText("1").click();

    await expect.element(button("Delete row")).toBeDisabled();
    await expect.element(button("Delete column")).toBeDisabled();
  });

  it("adds rows and columns beside the caret's cell with Ctrl-Alt and the arrow keys", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();
    await userEvent.keyboard("{Control>}{Alt>}{ArrowRight}{/Alt}{/Control}");
    await expect.poll(() => cellsOf(0).length).toBe(3);
    await userEvent.keyboard("{Control>}{Alt>}{ArrowLeft}{/Alt}{/Control}");
    await expect.poll(() => cellsOf(0).length).toBe(4);
    await userEvent.keyboard("{Control>}{Alt>}{ArrowDown}{/Alt}{/Control}");
    await expect.poll(() => rows().length).toBe(3);
    await userEvent.keyboard("{Control>}{Alt>}{ArrowUp}{/Alt}{/Control}");

    await expect.poll(() => rows().length).toBe(4);
  });

  it("adds no row above a header row with its shortcut either", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("A").click();
    await userEvent.keyboard("{Control>}{Alt>}{ArrowUp}{/Alt}{/Control}");

    expect(rows().map((row) => row.textContent)).toEqual(["AB", "12"]);
  });

  it("names a table action's shortcut in its tooltip", async () => {
    // Tooltips open at once, rather than after the page's delay
    document.documentElement.style.setProperty(
      "--terria-ds-tooltip-delay",
      "0ms"
    );
    onTestFinished(() => {
      document.documentElement.style.removeProperty(
        "--terria-ds-tooltip-delay"
      );
    });
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();
    await button("Add column after").hover();

    await expect
      .poll(() => page.getByRole("tooltip").element().textContent)
      .toMatch(/^Add column after.*⌃.*⌥.*→/);
  });

  it("shows a resize cursor while the pointer is at a column's edge", async () => {
    await render(<Form defaultValue={TABLE} />);
    const [first] = cellsOf(0);
    if (!first) throw new Error("No first cell");
    const box = first.getBoundingClientRect();
    const at = (x: number): void => {
      first.dispatchEvent(
        new MouseEvent("mousemove", {
          bubbles: true,
          clientX: x,
          clientY: box.top + box.height / 2
        })
      );
    };
    const cursor = (): string => getComputedStyle(textbox().element()).cursor;

    at(box.right - 1);
    await expect.poll(cursor).toBe("col-resize");
    at(box.left + box.width / 2);

    await expect.poll(cursor).not.toBe("col-resize");
  });

  it("resizes a column by dragging its edge, keeping its width", async () => {
    await render(<Form defaultValue={TABLE} />);
    const [first] = cellsOf(0);
    if (!first) throw new Error("No first cell");
    const box = first.getBoundingClientRect();
    const y = box.top + box.height / 2;
    const edge = box.right - 1;
    const mouse = (type: string, target: EventTarget, x: number): void => {
      target.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: y,
          button: 0,
          buttons: type === "mouseup" ? 0 : 1
        })
      );
    };

    mouse("mousemove", first, edge);
    await expect
      .poll(() => document.querySelector(".column-resize-handle"))
      .not.toBeNull();
    mouse("mousedown", first, edge);
    mouse("mousemove", window, edge + 80);
    mouse("mouseup", window, edge + 80);

    await expect.poll(html).toMatch(/<th colwidth="\d+"/);
    const width = Number(/<th colwidth="(\d+)"/.exec(html())?.[1]);
    expect(width).toBeGreaterThan(Math.round(box.width));
  });

  it("deletes the caret's row and column", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();
    await button("Delete column").click();
    await expect
      .poll(() => cellsOf(0).map((cell) => cell.textContent))
      .toEqual(["B"]);
    await textbox().getByText("2").click();
    await button("Delete row").click();

    await expect
      .poll(() => rows().map((row) => row.textContent))
      .toEqual(["B"]);
  });

  it("turns its header row off and on, pressed while it has one", async () => {
    await render(<Form defaultValue={TABLE} />);

    await textbox().getByText("1").click();
    await expect
      .element(button("Header row"))
      .toHaveAttribute("aria-pressed", "true");
    await button("Header row").click();
    await expect
      .poll(() => cellsOf(0).map((cell) => cell.tagName))
      .toEqual(["TD", "TD"]);
    await button("Header row").click();

    await expect
      .poll(() => cellsOf(0).map((cell) => cell.tagName))
      .toEqual(["TH", "TH"]);
  });

  it("deletes the table", async () => {
    await render(<Form defaultValue={`<p>Harbour</p>${TABLE}`} />);

    await textbox().getByText("1").click();
    await button("Delete table").click();

    await expect.poll(() => rows().length).toBe(0);
    await expect.element(textbox()).toHaveTextContent("Harbour");
  });

  it("marks an image without alt text as decorative, its alt left empty", async () => {
    await render(
      <Form defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="">`} />
    );

    await textbox().getByText("Harbour").click();
    await button("Image").click();
    await page
      .getByRole("textbox", { name: "Image URL" })
      .fill("/images/quay.png");
    await page.getByRole("textbox", { name: /^Alt text/ }).fill("  ");
    await button("Apply").click();

    await expect.poll(html).toContain('<img src="/images/quay.png" alt="">');
    expect(html()).toContain(`<img src="${IMAGE}" alt="">`);
  });

  it("inserts an image from a path on its own site", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Image").click();
    await page
      .getByRole("textbox", { name: "Image URL" })
      .fill("/images/quay.png");
    await button("Apply").click();

    await expect.poll(html).toContain('<img src="/images/quay.png"');
  });

  it("inserts an image from its address, described by its alt text", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Image").click();
    await expect.element(button("Apply")).toBeDisabled();
    await page.getByRole("textbox", { name: "Image URL" }).fill(IMAGE);
    await page
      .getByRole("textbox", { name: /^Alt text/ })
      .fill("The harbour at dusk");
    await button("Apply").click();

    await expect
      .poll(html)
      .toContain(`<img src="${IMAGE}" alt="The harbour at dusk">`);
    await expect
      .element(textbox().getByRole("img", { name: "The harbour at dusk" }))
      .toBeVisible();
  });

  it("captions a new image under it, where it is", async () => {
    await render(<Form defaultValue="<p>Harbour</p>" />);

    await textbox().getByText("Harbour").click();
    await button("Image").click();
    await page.getByRole("textbox", { name: "Image URL" }).fill(IMAGE);
    await page.getByRole("textbox", { name: /^Alt text/ }).fill("The harbour");
    await button("Apply").click();
    await userEvent.click(caption());
    await userEvent.keyboard("The harbour from the quay");

    await expect
      .poll(html)
      .toContain(
        `<figure><img src="${IMAGE}" alt="The harbour"><figcaption>The harbour from the quay</figcaption></figure>`
      );
  });

  it("edits a selected image's address and alt text from its menu", async () => {
    await render(
      <Form defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="Old">`} />
    );

    await textbox().getByRole("img", { name: "Old" }).click();
    await button("Edit image").click();
    await expect
      .element(page.getByRole("textbox", { name: /^Alt text/ }))
      .toHaveValue("Old");
    await page.getByRole("textbox", { name: /^Alt text/ }).fill("New");
    await button("Apply").click();

    await expect.poll(html).toContain(`<img src="${IMAGE}" alt="New">`);
  });

  it("keeps an image's form shown while it's written in, its image scrolled out of view", async () => {
    const lines = Array.from(
      { length: 40 },
      (_, i) => `<p>Line ${String(i)}</p>`
    ).join("");
    const screen = await render(
      <Form defaultValue={`<img src="${IMAGE}" alt="Old">${lines}`} />
    );
    const content = screen.container.querySelector<HTMLElement>(
      '[data-tds="rich-text-editor-content"]'
    );
    if (!content) throw new Error("No content");
    const image = textbox().getByRole("img", { name: "Old" });

    await image.click();
    await button("Edit image").click();
    await page.getByRole("textbox", { name: /^Alt text/ }).fill("New");
    // Scrolled just past its image and caption, as reaching its Apply button
    // can
    const figure = image.element().closest("figure");
    if (!figure) throw new Error("No figure");
    content.scrollTop +=
      figure.getBoundingClientRect().bottom -
      content.getBoundingClientRect().top +
      1;
    await new Promise((resolve) => setTimeout(resolve, 200));

    const menu = document.querySelector(
      '[data-tds="rich-text-editor-image-menu"]'
    );
    expect(menu && getComputedStyle(menu).visibility).toBe("visible");
    expect(document.activeElement).toBe(
      page.getByRole("textbox", { name: /^Alt text/ }).element()
    );
  });

  it("removes a selected image from its menu", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour">`}
      />
    );

    await textbox().getByRole("img", { name: "The harbour" }).click();
    await button("Remove image").click();

    await expect.poll(() => images().length).toBe(0);
    await expect.element(textbox()).toHaveTextContent("Harbour");
  });

  it("resizes an image by dragging its corner, keeping its shape and size", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour" width="200" height="100">`}
      />
    );
    const image = textbox().getByRole("img", { name: "The harbour" });
    await image.click();
    const handle = textbox()
      .element()
      .querySelector<HTMLElement>('[data-resize-handle="bottom-right"]');
    if (!handle) throw new Error("No resize handle");
    const box = handle.getBoundingClientRect();
    const mouse = (type: string, target: EventTarget, dx: number): void => {
      target.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          clientX: box.left + box.width / 2 + dx,
          clientY: box.top + box.height / 2 + dx / 2,
          button: 0,
          buttons: type === "mouseup" ? 0 : 1
        })
      );
    };

    mouse("mousedown", handle, 0);
    mouse("mousemove", document, -100);
    mouse("mouseup", document, -100);

    await expect.poll(html).toMatch(/<img [^>]*width="100"/);
    expect(html()).toMatch(/<img [^>]*height="50"/);
  });

  it("resizes an image by dragging its side, keeping its shape", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour" width="200" height="100">`}
      />
    );
    await textbox().getByRole("img", { name: "The harbour" }).click();
    const handle = textbox()
      .element()
      .querySelector<HTMLElement>('[data-resize-handle="right"]');
    if (!handle) throw new Error("No side handle");
    const box = handle.getBoundingClientRect();
    const mouse = (type: string, target: EventTarget, dx: number): void => {
      target.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          clientX: box.left + box.width / 2 + dx,
          clientY: box.top + box.height / 2,
          button: 0,
          buttons: type === "mouseup" ? 0 : 1
        })
      );
    };

    mouse("mousedown", handle, 0);
    mouse("mousemove", document, -100);
    mouse("mouseup", document, -100);

    await expect.poll(html).toMatch(/<img [^>]*width="100"/);
    expect(html()).toMatch(/<img [^>]*height="50"/);
  });

  it("captions a selected image where it is, its caption line showing a placeholder", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour">`}
      />
    );
    expect(caption().checkVisibility()).toBe(false);

    await textbox().getByRole("img", { name: "The harbour" }).click();
    await expect.poll(() => placeholderOf(caption())).toBe('"Add a caption"');
    expect(caption().checkVisibility()).toBe(true);
    await userEvent.click(caption());
    await userEvent.keyboard("From the quay");

    await expect
      .poll(html)
      .toContain("<figcaption>From the quay</figcaption></figure>");
  });

  it("hides a caption's placeholder once the caret's in it", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour">`}
      />
    );
    await textbox().getByRole("img", { name: "The harbour" }).click();
    await expect.poll(() => placeholderOf(caption())).toBe('"Add a caption"');

    await userEvent.click(caption());

    await expect.poll(() => placeholderOf(caption())).toBe("none");
    // Empty, it still has room for the caret, as editor text
    expect(caption().checkVisibility()).toBe(true);
    expect(caption().getBoundingClientRect().width).toBeGreaterThan(0);
    expect(
      textbox().element().classList.contains("ProseMirror-hideselection")
    ).toBe(false);
  });

  it("formats a caption's text as any text", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await userEvent.click(caption());
    await userEvent.keyboard(
      "{End}{Shift>}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{/Shift}"
    );
    await button("Bold").click();

    await expect
      .poll(html)
      .toContain("<figcaption>From the <strong>quay</strong></figcaption>");
  });

  it("disables what doesn't apply in a caption: its paragraph's style, and blocks", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await userEvent.click(caption());

    for (const name of [
      "Heading 1",
      "Bulleted list",
      "Table",
      "Video",
      "Clear formatting"
    ]) {
      await expect.element(button(name)).toBeDisabled();
    }
    for (const name of ["Bold", "Italic", "Text color", "Link", "Alignment"]) {
      await expect.element(button(name)).toBeEnabled();
    }
  });

  it("leaves a caption on Enter, for the text after its image", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure><p>Walk</p>`}
      />
    );

    await userEvent.click(caption());
    await userEvent.keyboard("{End}{Enter}On ");

    await expect
      .poll(html)
      .toContain(
        "<figcaption>From the quay</figcaption></figure><p>On Walk</p>"
      );
    expect(images()).toHaveLength(1);
  });

  it("selects its image on Backspace at a caption's start, rather than joining it to the text before", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await userEvent.click(caption());
    await userEvent.keyboard("{Home}{Backspace}");

    await expect.element(button("Edit image")).toBeVisible();
    expect(images()).toHaveLength(1);
    expect(textbox().element().textContent).toContain("Harbour");
  });

  it("edits an image's caption where it is", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await userEvent.click(caption());
    await userEvent.keyboard("{End} at dusk");

    await expect
      .poll(html)
      .toContain("<figcaption>From the quay at dusk</figcaption>");
  });

  it("aligns a selected image from the alignment menu", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour" width="100" height="50">`}
      />
    );
    const image = textbox().getByRole("img", { name: "The harbour" });
    const offsets = (): [number, number] => {
      const box = image.element().getBoundingClientRect();
      const text = textbox().element().getBoundingClientRect();
      return [
        Math.round(box.left - text.left),
        Math.round(text.right - box.right)
      ];
    };

    await image.click();
    await button("Alignment").click();
    await page.getByRole("menuitemradio", { name: "Align center" }).click();

    await expect
      .poll(html)
      .toMatch(/<img [^>]*style="display: block; margin-inline: auto;?"/);
    await expect
      .poll(() => Math.abs(offsets()[0] - offsets()[1]))
      .toBeLessThan(3);

    await button("Alignment").click();
    await page.getByRole("menuitemradio", { name: "Align right" }).click();
    await expect
      .poll(html)
      .toMatch(/<img [^>]*style="display: block; margin-inline-start: auto;?"/);
  });

  it("aligns a captioned image, its caption with it", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await textbox().getByRole("img", { name: "The harbour" }).click();
    await button("Alignment").click();
    await page.getByRole("menuitemradio", { name: "Align right" }).click();

    await expect.poll(html).toContain('<figure style="text-align: right;">');
  });

  it.each([
    [
      "centered",
      "display: block; margin-left: auto; margin-right: auto;",
      "Align center"
    ],
    ["floated right", "float: right;", "Align right"],
    ["floated left", "float: left;", "Align left"]
  ])(
    "keeps an image an older editor %s, aligned so",
    async (_, style, alignment) => {
      await render(
        <Form
          defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour" style="${style}">`}
        />
      );

      await textbox().getByRole("img", { name: "The harbour" }).click();
      await button("Alignment").click();

      await expect
        .element(page.getByRole("menuitemradio", { name: alignment }))
        .toHaveAttribute("aria-checked", "true");
    }
  );

  it.each([
    [
      "with its size as attributes",
      `<p>Walk</p><img src="${IMAGE}" alt="The harbour" width="120" height="60">`,
      { alt: "The harbour", width: 120 }
    ],
    [
      "with its width in its style",
      `<p>Walk</p><img src="${IMAGE}" alt="The harbour" style="width: 150px">`,
      { alt: "The harbour", width: 150 }
    ],
    [
      "in a paragraph, with text either side",
      `<p>Before <img src="${IMAGE}" alt="The harbour"> after</p>`,
      { alt: "The harbour", width: 200 }
    ]
  ])("keeps an image written %s", async (_, markup, expected) => {
    await render(<Form defaultValue={markup} />);

    await expect.poll(() => images().length).toBe(1);
    const [image] = images();
    expect(image?.getAttribute("src")).toBe(IMAGE);
    expect(image?.getAttribute("alt")).toBe(expected.alt);
    // At the size it was given, or its own: the test image is 200 wide
    await expect
      .poll(() => Math.round(image?.getBoundingClientRect().width ?? 0))
      .toBe(expected.width);
  });

  it("writes an old image's size back as an attribute, as it's saved", async () => {
    await render(
      <Form
        defaultValue={`<p>Walk</p><img src="${IMAGE}" alt="The harbour" style="width: 150px">`}
      />
    );

    await textbox().getByText("Walk").click();
    await userEvent.keyboard("{End}s");

    await expect.poll(html).toMatch(/<img [^>]*width="150"/);
  });

  it("keeps a captioned figure's image and caption", async () => {
    await render(
      <Form
        defaultValue={`<figure><img src="${IMAGE}" alt="The harbour"><figcaption>From the quay</figcaption></figure>`}
      />
    );

    await expect.poll(() => images().length).toBe(1);
    await expect.element(textbox().getByText("From the quay")).toBeVisible();
  });

  it.each([
    "https://www.youtube.com/embed/aqz-KE-bpKQ",
    "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ",
    "https://player.vimeo.com/video/76979871"
  ])("keeps a video an older editor embedded from %s", async (src) => {
    await render(
      <Form
        defaultValue={`<p>Walk</p><iframe src="${src}" width="560" height="315" title="The harbour walk"></iframe>`}
      />
    );

    await expect.poll(() => videos().length).toBe(1);
    expect(videos()[0]?.getAttribute("src")).toBe(src);
    expect(videos()[0]?.getAttribute("title")).toBe("The harbour walk");
  });

  it("drops an embed from anywhere but YouTube and Vimeo", async () => {
    await render(
      <Form
        defaultValue={
          '<p>Walk</p><iframe src="https://example.com/page"></iframe>'
        }
      />
    );

    await expect.element(textbox()).toHaveTextContent("Walk");
    expect(videos()).toHaveLength(0);
  });

  it.each([
    [
      "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
      "https://www.youtube.com/embed/aqz-KE-bpKQ"
    ],
    [
      "https://youtu.be/aqz-KE-bpKQ",
      "https://www.youtube.com/embed/aqz-KE-bpKQ"
    ],
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"]
  ])("embeds a video from its link %s, titled", async (link, embed) => {
    await render(<Form defaultValue="<p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await button("Video").click();
    await page.getByRole("textbox", { name: "Video URL" }).fill(link);
    await page
      .getByRole("textbox", { name: /^Title/ })
      .fill("The harbour walk");
    await button("Apply").click();

    await expect.poll(() => videos()[0]?.getAttribute("src")).toBe(embed);
    // Asked of the stub the tests' browser answers for the video sites with
    await expect.poll(() => commands.videoHostRequests()).toContain(embed);
    expect(html()).toContain(`src="${embed}"`);
    expect(html()).toContain('title="The harbour walk"');
  });

  it("insets a video's form in the toolbar's popover as in the video's own menu", async () => {
    await render(
      <Form
        defaultValue={
          '<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="Old"></iframe>'
        }
      />
    );
    // How far the form's address field is from the surface it's on
    const inset = (surface: string): { start: number; top: number } => {
      const field = page.getByRole("textbox", { name: "Video URL" }).element();
      const on = field.closest(surface);
      if (!on) throw new Error(`Not on ${surface}`);
      const fieldBox = field.getBoundingClientRect();
      const box = on.getBoundingClientRect();
      return {
        start: Math.round(fieldBox.left - box.left),
        top: Math.round(fieldBox.top - box.top)
      };
    };

    await textbox().getByText("Walk").click();
    await button("Video").click();
    // Once it's opened: it grows in to its size
    await expect
      .poll(() => inset('[data-tds="popover-dialog"]'))
      .toEqual({ start: 12, top: 40 });
    await userEvent.keyboard("{Escape}");

    const frame = textbox()
      .element()
      .querySelector<HTMLElement>('[data-tds="rich-text-editor-video"]');
    if (!frame) throw new Error("No video");
    await userEvent.click(frame);
    await button("Edit video").click();

    await expect
      .poll(() => inset('[data-tds="rich-text-editor-video-menu"]'))
      .toEqual({ start: 12, top: 40 });
  });

  it("embeds only a YouTube or Vimeo video, saying so", async () => {
    await render(<Form defaultValue="<p>Walk</p>" />);

    await textbox().getByText("Walk").click();
    await button("Video").click();
    await page
      .getByRole("textbox", { name: "Video URL" })
      .fill("https://example.com/video");

    await expect.element(button("Apply")).toBeDisabled();
    await expect
      .element(page.getByText("Use a YouTube or Vimeo link"))
      .toBeVisible();
  });

  it.each(["javascript:alert(1)", "https://example.com/page"])(
    "embeds nothing from %s given as content, not HTML",
    async (src) => {
      await render(
        <Form
          defaultValue={{
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Walk" }]
              },
              { type: "videoEmbed", attrs: { src, title: "Walk" } }
            ]
          }}
        />
      );

      await textbox().getByText("Walk").click();
      await userEvent.keyboard("{End}s");

      await expect.poll(html).toContain("Walks");
      expect(html()).not.toContain(src);
      expect(videos().filter((video) => video.hasAttribute("src"))).toEqual([]);
    }
  );

  describe("given the sites it embeds videos from", () => {
    // A council's own video site, whose watch links play at its embed address
    const councilTv: VideoProvider = {
      name: "Council TV",
      embedAddressOf: (link) => {
        const id = /^https:\/\/tv\.example\.gov\/(?:watch|embed)\/(\d+)$/.exec(
          link
        )?.[1];
        return id ? `https://tv.example.gov/embed/${id}` : undefined;
      }
    };

    it("embeds a video from one of them, from its link", async () => {
      await render(
        <Form defaultValue="<p>Walk</p>" videoProviders={[councilTv]} />
      );

      await textbox().getByText("Walk").click();
      await button("Video").click();
      await page
        .getByRole("textbox", { name: "Video URL" })
        .fill("https://tv.example.gov/watch/42");
      await button("Apply").click();

      await expect
        .poll(() => videos()[0]?.getAttribute("src"))
        .toBe("https://tv.example.gov/embed/42");
      expect(html()).toContain('src="https://tv.example.gov/embed/42"');
    });

    it("embeds only from them, naming them", async () => {
      await render(
        <Form
          defaultValue='<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ"></iframe>'
          videoProviders={[councilTv]}
        />
      );

      await expect.element(textbox()).toHaveTextContent("Walk");
      expect(videos()).toHaveLength(0);
      await textbox().getByText("Walk").click();
      await button("Video").click();
      await page
        .getByRole("textbox", { name: "Video URL" })
        .fill("https://www.youtube.com/watch?v=aqz-KE-bpKQ");

      await expect.element(button("Apply")).toBeDisabled();
      await expect
        .element(page.getByText("Use a Council TV link"))
        .toBeVisible();
    });
  });

  it("plays a video once it's selected, the click that selects it not playing it", async () => {
    await render(
      <Form
        defaultValue={
          '<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="The walk"></iframe>'
        }
      />
    );
    await expect.poll(() => videos().length).toBe(1);
    const takesClicks = (): string => {
      const [video] = videos();
      return video ? getComputedStyle(video).pointerEvents : "";
    };

    expect(takesClicks()).toBe("none");
    const frame = textbox()
      .element()
      .querySelector<HTMLElement>('[data-tds="rich-text-editor-video"]');
    if (!frame) throw new Error("No video");
    await userEvent.click(frame);

    await expect.poll(takesClicks).toBe("auto");
  });

  it("plays a video while the text is read, not edited", async () => {
    await render(
      <Form
        isReadOnly
        defaultValue={
          '<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="The walk"></iframe>'
        }
      />
    );

    await expect.poll(() => videos().length).toBe(1);
    const [video] = videos();
    if (!video) throw new Error("No video");
    expect(getComputedStyle(video).pointerEvents).toBe("auto");
  });

  it("edits and removes a selected video from its menu", async () => {
    await render(
      <Form
        defaultValue={
          '<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="Old"></iframe>'
        }
      />
    );

    await expect.poll(() => videos().length).toBe(1);
    // An embed doesn't take clicks while it's edited, so its frame selects it
    const frame = (): HTMLElement => {
      const element = textbox()
        .element()
        .querySelector<HTMLElement>('[data-tds="rich-text-editor-video"]');
      if (!element) throw new Error("No video");
      return element;
    };
    await userEvent.click(frame());
    await button("Edit video").click();
    await page.getByRole("textbox", { name: /^Title/ }).fill("New");
    await button("Apply").click();
    await expect.poll(html).toContain('title="New"');

    // Still selected, as it was edited
    await button("Remove video").click();
    await expect.poll(() => videos().length).toBe(0);
  });

  it("disables what doesn't apply to a selected image", async () => {
    await render(
      <Form
        defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="The harbour">`}
      />
    );

    await textbox().getByRole("img", { name: "The harbour" }).click();

    for (const name of [
      "Bold",
      "Italic",
      "Subscript",
      "Heading 1",
      "Bulleted list",
      "Text color",
      "Highlight color",
      "Link",
      "Table",
      "Video",
      "Clear formatting"
    ]) {
      await expect.element(button(name)).toBeDisabled();
    }
    for (const name of ["Image", "Alignment", "Clear content"]) {
      await expect.element(button(name)).toBeEnabled();
    }

    await textbox().getByText("Harbour").click();
    await expect.element(button("Bold")).toBeEnabled();
  });

  it("disables what doesn't apply to a selected video", async () => {
    await render(
      <Form
        defaultValue={
          '<p>Walk</p><iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="The walk"></iframe>'
        }
      />
    );
    await expect.poll(() => videos().length).toBe(1);
    const frame = textbox()
      .element()
      .querySelector<HTMLElement>('[data-tds="rich-text-editor-video"]');
    if (!frame) throw new Error("No video");

    await userEvent.click(frame);

    await expect.element(button("Video")).toBeEnabled();
    for (const name of ["Image", "Alignment", "Bold", "Heading 1"]) {
      await expect.element(button(name)).toBeDisabled();
    }
  });

  it("disables formats in code, which keeps none", async () => {
    await render(<Form defaultValue="<pre><code>start()</code></pre>" />);

    await textbox().getByText("start()").click();

    for (const name of ["Bold", "Italic", "Text color", "Highlight color"]) {
      await expect.element(button(name)).toBeDisabled();
    }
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

  it("renders once its editor is made, as in Next.js, which makes it after the first render", async () => {
    // What Tiptap does in Next.js, and on a server, where it's never made
    const madeAfterFirstRender = { immediatelyRender: false, autofocus: false };
    await render(
      <Form
        defaultValue="<p>Harbour</p>"
        editorOptions={madeAfterFirstRender}
      />
    );

    await textbox().getByText("Harbour").click();
    await userEvent.keyboard("{End}s");

    await expect.poll(html).toBe("<p>Harbours</p>");
    await expect.element(page.getByText("8 characters")).toBeVisible();
  });

  describe("made read-only with a control open", () => {
    it("closes its colors", async () => {
      const { rerender } = await render(<Form defaultValue="<p>Harbour</p>" />);

      await textbox().click();
      await userEvent.keyboard(selectAll);
      await button("Text color").click();
      await expect
        .element(page.getByRole("dialog", { name: "Text color" }))
        .toBeVisible();
      await rerender(<Form defaultValue="<p>Harbour</p>" isReadOnly />);

      await expect
        .element(page.getByRole("dialog", { name: "Text color" }))
        .not.toBeInTheDocument();
    });

    it("changes nothing from a menu still open", async () => {
      const { rerender } = await render(<Form defaultValue="<p>Harbour</p>" />);

      await textbox().getByText("Harbour").click();
      await button("Alignment").click();
      await rerender(<Form defaultValue="<p>Harbour</p>" isReadOnly />);
      await page.getByRole("menuitemradio", { name: "Align center" }).click();

      await expect.element(textbox().getByText("Harbour")).toBeVisible();
      expect(html()).not.toContain("text-align");
    });
  });

  it("clears everything in it", async () => {
    await render(<Form defaultValue="<p>Harbour</p><p>Bridge</p>" />);

    await button("Clear content").click();

    await expect.element(textbox()).toHaveTextContent("");
  });

  it("clears an image without a caption, the only thing in it", async () => {
    await render(<Form defaultValue={`<img src="${IMAGE}" alt="Quay">`} />);

    await button("Clear content").click();

    await expect
      .element(textbox().getByRole("img", { name: "Quay" }))
      .not.toBeInTheDocument();
  });

  it("gives back an image without a caption, its text deleted", async () => {
    await render(
      <Form defaultValue={`<p>Harbour</p><img src="${IMAGE}" alt="Quay">`} />
    );

    await textbox().getByText("Harbour").click();
    await userEvent.keyboard("{End}{Backspace>7/}");

    await expect.poll(html).toContain(`<img src="${IMAGE}" alt="Quay">`);
  });

  it("gives back a table nothing's written in yet, the only thing in it", async () => {
    await render(<Form />);

    await textbox().click();
    await button("Table").click();
    await page.getByRole("gridcell", { name: "2 rows, 2 columns" }).click();

    await expect.poll(html).toContain("<table");
    await expect.element(button("Clear content")).toBeEnabled();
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
    await expect.element(button("Link")).toBeDisabled();
    await expect.element(button("Table")).toBeDisabled();
    await expect.element(button("Image")).toBeDisabled();
    await expect.element(button("Video")).toBeDisabled();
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
