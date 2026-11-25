import type { Editor } from "@tiptap/core";

// Shown whether or not there's text in them
const CONTENT_WITHOUT_TEXT = new Set(["image", "table"]);

/**
 * Whether the editor has nothing in it. Tiptap's own isEmpty counts a node
 * as empty while nothing in it has text: an image without a caption, or a
 * table nothing's written in yet. Those are content here
 */
const isEmpty = (editor: Editor): boolean => {
  let hasContent = false;
  editor.state.doc.descendants((node) => {
    hasContent ||= CONTENT_WITHOUT_TEXT.has(node.type.name);
    return !hasContent;
  });

  return editor.isEmpty && !hasContent;
};

export { isEmpty };
