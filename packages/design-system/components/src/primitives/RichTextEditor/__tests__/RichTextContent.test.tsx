import { useEffect, type ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { RichTextContent, RichTextEditor, useRichTextEditor, vimeo } from "..";

const IMAGE = new URL("./harbour.svg", import.meta.url).href;
const YOUTUBE = "https://www.youtube.com/embed/dQw4w9WgXcQ";

const shown = async (html: string, element = "div"): Promise<HTMLElement> => {
  const screen = await render(<RichTextContent html={html} />);
  const content = screen.container.querySelector<HTMLElement>(element);
  if (!content) throw new Error(`No ${element}`);
  return content;
};

// Gives the editor's HTML for its content, as it saves it
const EditorHtml = ({ onHtml }: { onHtml: (html: string) => void }): null => {
  const { editor } = useRichTextEditor();
  useEffect(() => {
    onHtml(editor.getHTML());
  }, [editor, onHtml]);
  return null;
};

const writtenInEditor = async (content: string): Promise<string> =>
  new Promise((resolve) => {
    const Editor = (): ReactElement => (
      <RichTextEditor aria-label="Scene" defaultValue={content}>
        <EditorHtml onHtml={resolve} />
      </RichTextEditor>
    );
    void render(<Editor />);
  });

describe("RichTextContent", () => {
  it("shows an old story's markup as it was written", async () => {
    const content = await shown(
      `<p><span style="font-size: 18pt; color: #e03e2d;">Flood</span></p>` +
        `<table style="width: 100%;" border="1"><tbody><tr><td>Rocklea</td></tr></tbody></table>` +
        `<p><img src="${IMAGE}" alt="Quay" style="max-height: 350px; width: auto;"></p>`
    );

    const flood = content.querySelector("span");
    expect(flood?.textContent).toBe("Flood");
    expect(flood?.style.fontSize).toBe("18pt");
    expect(content.querySelector("table")?.style.width).toBe("100%");
    expect(content.querySelector("td")?.textContent).toBe("Rocklea");
    expect(content.querySelector("img")?.style.maxHeight).toBe("350px");
  });

  it("embeds a video only from a site the editor embeds from", async () => {
    const content = await shown(
      `<iframe src="${YOUTUBE}"></iframe>` +
        `<iframe src="https://example.com/page"></iframe>` +
        `<iframe src="javascript:alert(1)"></iframe>`
    );

    const frames = [...content.querySelectorAll("iframe")];
    expect(frames.map((frame) => frame.getAttribute("src"))).toEqual([YOUTUBE]);
  });

  it("embeds videos from the sites it's given", async () => {
    const screen = await render(
      <RichTextContent
        html={
          `<iframe src="${YOUTUBE}"></iframe>` +
          `<iframe src="https://player.vimeo.com/video/76979871"></iframe>`
        }
        videoProviders={[vimeo]}
      />
    );

    const frames = [...screen.container.querySelectorAll("iframe")];
    expect(frames.map((frame) => frame.getAttribute("src"))).toEqual([
      "https://player.vimeo.com/video/76979871"
    ]);
  });

  it("plays a video file, as an old story's media inserted it", async () => {
    const content = await shown(
      `<video controls="controls"><source src="https://example.com/flood.mp4" type="video/mp4"></video>`
    );

    expect(content.querySelector("video")?.hasAttribute("controls")).toBe(true);
    expect(content.querySelector("source")?.getAttribute("src")).toBe(
      "https://example.com/flood.mp4"
    );
  });

  it("runs nothing from its text", async () => {
    const content = await shown(
      `<p onclick="alert(1)">Harbour</p><script>alert(1)</script>` +
        `<img src="x" onerror="alert(1)">`
    );

    expect(content.querySelector("script")).toBeNull();
    expect(content.querySelector("p")?.hasAttribute("onclick")).toBe(false);
    expect(content.querySelector("img")?.hasAttribute("onerror")).toBe(false);
  });

  it("opens a link to another site in a new tab, marked with the external link icon", async () => {
    const content = await shown(
      `<p><a href="https://example.com/flood">Flood</a> <a href="/walks">Walks</a></p>`
    );

    const [out, within] = [...content.querySelectorAll("a")];
    expect(out?.getAttribute("target")).toBe("_blank");
    expect(out?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(out?.querySelector('[data-tds="link-icon"] svg')).not.toBeNull();
    expect(out?.textContent).toBe("Flood");
    expect(within?.querySelector('[data-tds="link-icon"]')).toBeNull();
  });

  it("doesn't link to an address the editor wouldn't", async () => {
    const content = await shown(
      `<p><a href="javascript:alert(1)">Harbour</a></p>`
    );

    expect(content.querySelector("a")?.hasAttribute("href")).toBe(false);
    expect(content.textContent).toBe("Harbour");
  });

  it("shows what the editor writes as the editor has it", async () => {
    const html = await writtenInEditor(
      `<figure style="text-align: center;"><img src="${IMAGE}" alt="Quay"><figcaption>The quay</figcaption></figure>` +
        `<table><tbody><tr><th><p>Suburb</p></th></tr><tr><td><p>Rocklea</p></td></tr></tbody></table>` +
        `<iframe src="${YOUTUBE}"></iframe>` +
        `<p style="text-align: right;"><a href="https://example.com">Flood</a></p>`
    );

    const content = await shown(html);

    expect(content.querySelector("figure img")?.getAttribute("alt")).toBe(
      "Quay"
    );
    expect(content.querySelector("figcaption")?.textContent).toBe("The quay");
    expect(content.querySelector("th")?.textContent).toBe("Suburb");
    expect(content.querySelector("iframe")?.getAttribute("src")).toBe(YOUTUBE);
    const link = content.querySelector("a");
    expect(link?.closest("p")?.style.textAlign).toBe("right");
    expect(link?.querySelector('[data-tds="link-icon"]')).not.toBeNull();
  });
});
