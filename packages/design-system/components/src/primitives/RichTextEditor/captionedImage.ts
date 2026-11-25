import {
  mergeAttributes,
  type Editor,
  type NodeViewRendererProps
} from "@tiptap/core";
import { Image, type ImageOptions } from "@tiptap/extension-image";
import type { Node } from "@tiptap/pm/model";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";

type ImageAlignment = "left" | "center" | "right";

type CaptionedImageOptions = ImageOptions & {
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

const imageAlignmentOf = (node: Node): ImageAlignment | null => {
  const alignment: unknown = node.attrs["textAlign"];
  return isAlignment(alignment) ? alignment : null;
};

// The image whose caption the caret is in, if it's in one
const captionedImageAt = (
  editor: Editor
): { pos: number; node: Node } | undefined => {
  const { $from } = editor.state.selection;
  if (editor.state.selection instanceof NodeSelection) return undefined;
  const node = $from.parent;
  return node.type.name === "image" ? { pos: $from.before(), node } : undefined;
};

/**
 * An image from an address, with its alt text, an alignment, a size it's
 * resized to by its corners and sides, and a caption under it: text of its
 * own, written and formatted where it is, as any text. It's written as an
 * img, or a figure with its caption, and read from either: from an img's
 * width and height attributes, or the pixels of its style's, and its
 * alignment from its float or margins
 */
const CaptionedImage = Image.extend<CaptionedImageOptions>({
  content: "inline*",
  // Its caption isn't joined to the text around it
  isolating: true,

  addOptions() {
    return {
      ...(this.parent?.() as ImageOptions),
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
        contentElement: "figcaption",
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
    const isCaptioned = node.content.size > 0;
    const alignment = imageAlignmentOf(node);
    const imageStyle =
      !isCaptioned && alignment ? IMAGE_ALIGNMENTS[alignment] : null;
    const image = [
      "img",
      mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
        imageStyle ? { style: imageStyle } : {}
      )
    ] as const;
    if (!isCaptioned) return image;
    return [
      "figure",
      alignment ? { style: `text-align: ${alignment};` } : {},
      image,
      ["figcaption", {}, 0]
    ];
  },

  addKeyboardShortcuts() {
    return {
      // Enter leaves the caption for the text after its image
      Enter: () => {
        const captioned = captionedImageAt(this.editor);
        if (!captioned) return false;
        const after = captioned.pos + captioned.node.nodeSize;
        return this.editor.commands.command(({ tr, state }) => {
          const paragraph = state.schema.nodes["paragraph"];
          if (!tr.doc.resolve(after).nodeAfter?.isTextblock && paragraph) {
            tr.insert(after, paragraph.create());
          }
          tr.setSelection(TextSelection.create(tr.doc, after + 1));
          tr.scrollIntoView();
          return true;
        });
      },
      // Backspace at the caption's start selects its image
      Backspace: () => {
        const captioned = captionedImageAt(this.editor);
        const { selection } = this.editor.state;
        if (!captioned || !selection.empty || selection.$from.parentOffset > 0)
          return false;
        return this.editor.commands.setNodeSelection(captioned.pos);
      }
    };
  },

  // The resizable image, in a figure with its caption under it, the node's
  // own text. An empty caption shows while its image is selected or the
  // caret's in it
  addNodeView() {
    const parent = this.parent?.();
    if (!parent) return null;
    const { captionPlaceholder } = this.options;
    return (props: NodeViewRendererProps) => {
      const view = parent(props);
      const { editor, getPos } = props;
      let node = props.node;
      const figure = document.createElement("figure");
      figure.dataset["tds"] = "rich-text-editor-image";
      const caption = document.createElement("figcaption");
      caption.dataset["placeholder"] = captionPlaceholder;
      view.dom.contentEditable = "false";
      figure.append(view.dom, caption);
      // A click on the image selects it whole, as it would without a caption;
      // its handles resize it
      const isOnImage = (event: Event): boolean =>
        event.target instanceof Element &&
        view.dom.contains(event.target) &&
        !event.target.closest("[data-resize-handle]");
      view.dom.addEventListener("mousedown", (event) => {
        const pos = getPos();
        if (!isOnImage(event) || pos === undefined) return;
        event.preventDefault();
        editor.chain().focus().setNodeSelection(pos).run();
      });

      const show = (): void => {
        caption.toggleAttribute("data-empty", node.content.size === 0);
        const alignment = imageAlignmentOf(node) ?? "left";
        figure.style.alignItems = FIGURE_ALIGNMENTS[alignment];
        figure.style.textAlign = alignment;
      };
      const showEditing = (): void => {
        const pos = getPos();
        const { selection } = editor.state;
        const isEditing =
          pos !== undefined &&
          !(selection instanceof NodeSelection) &&
          selection.from > pos &&
          selection.to < pos + node.nodeSize;
        caption.toggleAttribute("data-editing", isEditing);
      };
      editor.on("selectionUpdate", showEditing);
      show();

      return {
        dom: figure,
        contentDOM: caption,
        update: (updated, decorations, innerDecorations) => {
          if (!view.update?.(updated, decorations, innerDecorations))
            return false;
          node = updated;
          show();
          showEditing();
          return true;
        },
        // The image's clicks are its own, selecting it
        stopEvent: (event) => event.type === "mousedown" && isOnImage(event),
        destroy: () => {
          editor.off("selectionUpdate", showEditing);
          view.destroy?.();
        },
        // Resizing changes what's shown, not the document; the caption's
        // text is the editor's
        ignoreMutation: (mutation) =>
          mutation.type === "selection"
            ? false
            : !caption.contains(mutation.target) ||
              mutation.type === "attributes"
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
