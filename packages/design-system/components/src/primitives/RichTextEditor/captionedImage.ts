import { mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";
import type { Node } from "@tiptap/pm/model";

// A size written as a number of pixels in a style, as an old editor's
// resized image has
const pixels = (value: string): string | null => {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match?.[1] ?? null;
};

const sizeOf = (image: HTMLElement, name: "width" | "height"): string | null =>
  image.getAttribute(name) ?? pixels(image.style[name]);

const captionOf = (node: Node): string | null => {
  const caption: unknown = node.attrs["caption"];
  return typeof caption === "string" && caption ? caption : null;
};

/**
 * An image from an address, with its alt text, an optional caption under it,
 * and a size it's resized to by its corners and sides. It's written as an img, or a
 * figure with its caption, and read from either: from an img's width and
 * height attributes, or the pixels of its style's
 */
const CaptionedImage = Image.extend({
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
      caption: { default: null, rendered: false, parseHTML: () => null }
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
          return {
            src,
            alt: image.getAttribute("alt"),
            title: image.getAttribute("title"),
            width: sizeOf(image, "width"),
            height: sizeOf(image, "height"),
            caption:
              element.querySelector("figcaption")?.textContent.trim() ?? null
          };
        }
      },
      ...(this.parent?.() ?? [])
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const image = [
      "img",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)
    ] as const;
    const caption = captionOf(node);
    return caption ? ["figure", {}, image, ["figcaption", {}, caption]] : image;
  },

  // The resizable image, in a figure with its caption under it
  addNodeView() {
    const parent = this.parent?.();
    if (!parent) return null;
    return (props: NodeViewRendererProps) => {
      const view = parent(props);
      const figure = document.createElement("figure");
      figure.dataset["tds"] = "rich-text-editor-image";
      const caption = document.createElement("figcaption");
      const showCaption = (node: Node): void => {
        const text = captionOf(node);
        caption.textContent = text ?? "";
        caption.hidden = text === null;
      };
      figure.append(view.dom, caption);
      showCaption(props.node);
      return {
        dom: figure,
        update: (node, decorations, innerDecorations) => {
          if (!view.update?.(node, decorations, innerDecorations)) return false;
          showCaption(node);
          return true;
        },
        destroy: () => view.destroy?.(),
        // The resizing changes the image's size as it's dragged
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
