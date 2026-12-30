import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { htmlToReact } from "../htmlToReact";

type Options = Partial<Parameters<typeof htmlToReact>[1]>;

// What it shows, with no custom components unless given
const shownFor = async (html: string, options?: Options) => {
  const screen = await render(
    htmlToReact(html, {
      components: new Map(),
      underLevel: 1,
      allowAttributes: [],
      ...options
    })
  );
  return screen.container.innerHTML;
};

describe("htmlToReact", () => {
  // React reports what it can't make of an element on the console
  beforeEach(() => {
    vi.spyOn(console, "error");
  });
  afterEach(() => {
    expect(console.error).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it.each([
    ["attributes", '<p class="note" style="color: red; --gap: 2px">Note</p>'],
    ["an attribute with no value", '<details open=""><p>Inside</p></details>'],
    ["a link", '<a href="https://example.com" title="More">Go</a>'],
    ["pictures and line breaks", '<p>One<br>Two <img src="data:," alt=""></p>']
  ])("shows %s as written", async (_, html) => {
    expect(await shownFor(html)).toBe(html);
  });

  it("shows a table without the space between its cells", async () => {
    expect(
      await shownFor(
        '<table> <tbody> <tr> <td colspan="2">A b</td> </tr> </tbody> </table>'
      )
    ).toBe('<table><tbody><tr><td colspan="2">A b</td></tr></tbody></table>');
  });

  it.each([
    ["a script", "<p>Hi<script>x()</script></p>", "<p>Hi</p>"],
    ["an event handler", '<p onclick="x()">Hi</p>', "<p>Hi</p>"],
    [
      "a link that runs a script",
      '<a href="javascript:x()">Go</a>',
      "<a>Go</a>"
    ],
    [
      "where a link opens",
      '<a href="/about" target="_self">Go</a>',
      '<a href="/about">Go</a>'
    ],
    [
      "styles for the page",
      "<p>Hi</p><style>p { color: red }</style>",
      "<p>Hi</p>"
    ],
    [
      "a form, but not its text",
      '<form action="/x"><label>Password</label><input type="password"><textarea></textarea><select></select><button>Send</button></form>',
      "<label>Password</label>Send"
    ],
    [
      "a picture's links, which would replace the map",
      '<img src="data:," alt="Sites" usemap="#sites"><map name="sites"><area href="https://example.com" alt="One"></map>',
      '<img src="data:," alt="Sites" usemap="#sites"><map name="sites"></map>'
    ],
    [
      "a tag React can't show with anything in it, but not its text",
      "<p>One</p><menuitem>Two</menuitem>",
      "<p>One</p>Two"
    ],
    [
      "a tag with no component, but not its text",
      "<p>See <gizmo>this</gizmo></p>",
      "<p>See this</p>"
    ]
  ])("leaves out %s", async (_, html, shown) => {
    expect(await shownFor(html)).toBe(shown);
  });

  it("keeps an attribute it's told to allow, but never an event handler", async () => {
    expect(
      await shownFor('<a href="/about" target="_self" onclick="x()">Go</a>', {
        allowAttributes: ["target", "onclick"]
      })
    ).toBe('<a href="/about" target="_self">Go</a>');
  });

  it("leaves out what can be pressed, but not its text, where nothing can be", async () => {
    expect(
      await shownFor(
        '<a href="/about">Go</a> <b>now</b> <details><summary>More</summary> text</details><video controls src="/a.mp4"></video>',
        { isInteractive: false }
      )
    ).toBe("Go <b>now</b> More text");
  });

  it("nests its headings under the one it's in, in the order it has them", async () => {
    expect(
      await shownFor(
        "<h2>Disclaimer</h2><h3>Sources</h3><h4>Notes</h4><h6>More</h6>",
        { underLevel: 3 }
      )
    ).toBe("<h4>Disclaimer</h4><h5>Sources</h5><h6>Notes</h6><h6>More</h6>");
  });

  it("keeps a heading's attributes and contents when it nests it", async () => {
    expect(await shownFor('<h1 id="notes">Some <em>notes</em></h1>')).toBe(
      '<h2 id="notes">Some <em>notes</em></h2>'
    );
  });

  it("has nothing to focus where it can't be interactive, even if allowed", async () => {
    const html = '<span tabindex="0" class="note">Source</span>';

    expect(await shownFor(html)).toBe(html);
    expect(
      await shownFor(html, {
        isInteractive: false,
        allowAttributes: ["tabindex"]
      })
    ).toBe('<span class="note">Source</span>');
  });
});
