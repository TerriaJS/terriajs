import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

/** The kind of node selected whole, as an image or a video is, if one is */
const selectedNodeName = (editor: Editor): string | undefined => {
  const { selection } = editor.state;
  return selection instanceof NodeSelection
    ? selection.node.type.name
    : undefined;
};

/**
 * Whether the selection is text that formats apply to: not an image or a
 * video, nor code, which keeps none
 */
const canFormatText = (editor: Editor): boolean =>
  selectedNodeName(editor) === undefined && !editor.isActive("codeBlock");

/**
 * Whether the selection is text whose paragraphs can be restyled: not an
 * image or a video, nor an image's caption, which is a line of its own
 */
const canStyleBlocks = (editor: Editor): boolean =>
  selectedNodeName(editor) === undefined && !editor.isActive("image");

/** Whether the selection is text, or an image, either of which aligns */
const canAlign = (editor: Editor): boolean => {
  const node = selectedNodeName(editor);
  return node === undefined || node === "image";
};

export { canAlign, canFormatText, canStyleBlocks, selectedNodeName };
