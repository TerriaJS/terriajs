import { mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { Image, type ImageOptions } from "@tiptap/extension-image";
import type { Node } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";

type ImageAlignment = "left" | "center" | "right";

type CaptionedImageOptions = ImageOptions & {
  /** The caption's name, for assistive technology */
  captionLabel: string;
  /** Shown on a selected image's empty caption */
  captionPlaceholder: string;
};

// A size written as a number of pixels in a style, as an old editor's
// resized image has
const pixels = (value: string): string | null => {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match?.[1] ?? null;
};

const sizeOf = (image: HTMLElement, name: "width" | "height"): string | null =>
  image.getAttribute(name) ?? pixels(image.style[name]);

const isAlignment = (value: unknown): value is ImageAlignment =>
  value === "left" || value === "center" || value === "right";

// An image's alignment as an older editor wrote it: floated to a side, or
// centred by its margins
const alignmentOf = (image: HTMLElement): ImageAlignment | null => {
  const { style } = image;
  if (style.float === "left" || style.float === "right") return style.float;
  const startAuto =
    style.marginLeft === "auto" || style.marginInlineStart === "auto";
  const endAuto =
    style.marginRight === "auto" || style.marginInlineEnd === "auto";
  if (startAuto && endAuto) return "center";
  return startAuto ? "right" : null;
};

// How an image with no caption is aligned: it's a block, its margins
// placing it. Left is where it is anyway
const IMAGE_ALIGNMENTS: Record<ImageAlignment, string | null> = {
  left: null,
  center: "display: block; margin-inline: auto;",
  right: "display: block; margin-inline-start: auto;"
};

// Where the editor's figure, a column, places its image and caption
const FIGURE_ALIGNMENTS: Record<ImageAlignment, string> = {
  left: "flex-start",
  center: "center",
  right: "flex-end"
};

const captionOf = (node: Node): string | null => {
  const caption: unknown = node.attrs["caption"];
  return typeof caption === "string" && caption ? caption : null;
};

const imageAlignmentOf = (node: Node): ImageAlignment | null => {
  const alignment: unknown = node.attrs["textAlign"];
  return isAlignment(alignment) ? alignment : null;
};

/**
 * An image from an address, with its alt text, an optional caption under
 * it, an alignment, and a size it's resized to by its corners and sides. Its
 * caption is written where it is, on a line under the selected image. It's
 * written as an img, or a figure with its caption, and read from either:
 * from an img's width and height attributes, or the pixels of its style's,
 * and its alignment from its float or margins
 */
const CaptionedImage = Image.extend<CaptionedImageOptions>({
  addOptions() {
    return {
      ...(this.parent?.() as ImageOptions),
      captionLabel: "Caption",
      captionPlaceholder: "Add a caption"
    };
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element: HTMLElement) => sizeOf(element, "width")
      },
      height: {
        default: null,
        parseHTML: (element: HTMLElement) => sizeOf(element, "height")
      },
      // Written as the figure's caption, not on the img
      caption: { default: null, rendered: false, parseHTML: () => null },
      // Written as the img's margins, or its figure's text alignment
      textAlign: {
        default: null,
        rendered: false,
        parseHTML: (element: HTMLElement) => alignmentOf(element)
      }
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure",
        getAttrs: (element: HTMLElement) => {
          const image = element.querySelector<HTMLImageElement>("img[src]");
          const src = image?.getAttribute("src");
          if (!image || !src) return false;
          const figureAlignment = element.style.textAlign;
          return {
            src,
            alt: image.getAttribute("alt"),
            title: image.getAttribute("title"),
            width: sizeOf(image, "width"),
            height: sizeOf(image, "height"),
            caption:
              element.querySelector("figcaption")?.textContent.trim() ?? null,
            textAlign: isAlignment(figureAlignment)
              ? figureAlignment
              : alignmentOf(image)
          };
        }
      },
      ...(this.parent?.() ?? [])
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const caption = captionOf(node);
    const alignment = imageAlignmentOf(node);
    const imageStyle =
      !caption && alignment ? IMAGE_ALIGNMENTS[alignment] : null;
    const image = [
      "img",
      mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
        imageStyle ? { style: imageStyle } : {}
      )
    ] as const;
    if (!caption) return image;
    return [
      "figure",
      alignment ? { style: `text-align: ${alignment};` } : {},
      image,
      ["figcaption", {}, caption]
    ];
  },

  // The resizable image, in a figure with its caption line under it: written
  // where it is, as an attribute, shown while the image is selected or the
  // caption has text
  addNodeView() {
    const parent = this.parent?.();
    if (!parent) return null;
    const { captionLabel, captionPlaceholder } = this.options;
    return (props: NodeViewRendererProps) => {
      const view = parent(props);
      const { editor, getPos } = props;
      const figure = document.createElement("figure");
      figure.dataset["tds"] = "rich-text-editor-image";
      const caption = document.createElement("figcaption");
      caption.contentEditable = "true";
      caption.setAttribute("role", "textbox");
      caption.setAttribute("aria-label", captionLabel);
      caption.setAttribute("aria-placeholder", captionPlaceholder);
      caption.dataset["placeholder"] = captionPlaceholder;
      figure.append(view.dom, caption);

      const markEmpty = (): void => {
        caption.toggleAttribute("data-empty", !caption.textContent.trim());
      };
      const show = (node: Node): void => {
        const text = captionOf(node) ?? "";
        // Not while it's being written, which would move its caret
        if (
          document.activeElement !== caption &&
          caption.textContent !== text
        ) {
          caption.textContent = text;
        }
        markEmpty();
        const alignment = imageAlignmentOf(node) ?? "left";
        figure.style.alignItems = FIGURE_ALIGNMENTS[alignment];
        figure.style.textAlign = alignment;
      };

      caption.addEventListener("input", () => {
        markEmpty();
        const pos = getPos();
        if (pos === undefined) return;
        const text = caption.textContent.trim();
        editor.view.dispatch(
          editor.state.tr.setNodeAttribute(pos, "caption", text || null)
        );
      });
      // Written in, the caption takes the selection off its image: a
      // selected image hides the editor's caret and selection, which the
      // caption needs. The editor's text, not focused, keeps the caption's
      // focus
      caption.addEventListener("focus", () => {
        const pos = getPos();
        if (pos === undefined) return;
        const { state } = editor;
        const after = state.doc.resolve(
          Math.min(pos + props.node.nodeSize, state.doc.content.size)
        );
        editor.view.dispatch(state.tr.setSelection(TextSelection.near(after)));
      });
      // Enter finishes the caption, back to its image, rather than starting
      // a line in it
      caption.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        const pos = getPos();
        if (pos !== undefined) {
          editor.chain().setNodeSelection(pos).focus().run();
        }
      });
      show(props.node);

      return {
        dom: figure,
        update: (node, decorations, innerDecorations) => {
          if (!view.update?.(node, decorations, innerDecorations)) return false;
          show(node);
          return true;
        },
        destroy: () => view.destroy?.(),
        // The caption's own events and edits are its, not the editor's
        stopEvent: (event: Event) =>
          event.target instanceof globalThis.Node &&
          caption.contains(event.target),
        // The resizing and the caption change what's shown, not the document
        ignoreMutation: () => true
      };
    };
  }
}).configure({
  inline: false,
  // An old editor kept pasted images in the HTML, as data: addresses
  allowBase64: true,
  resize: {
    enabled: true,
    directions: [
      "top-left",
      "top",
      "top-right",
      "right",
      "bottom-right",
      "bottom",
      "bottom-left",
      "left"
    ],
    minWidth: 48,
    minHeight: 48,
    alwaysPreserveAspectRatio: true
  }
});

export { CaptionedImage };
export type { CaptionedImageOptions, ImageAlignment };
