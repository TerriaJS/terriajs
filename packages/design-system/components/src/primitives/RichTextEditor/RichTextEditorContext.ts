import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { createContext, useContext, useState } from "react";
import type { VideoProvider } from "./videoEmbed";

type RichTextEditorContextValue = {
  editor: Editor;
  isDisabled: boolean;
  isReadOnly: boolean;
  maxLength: number | undefined;
  videoProviders: readonly VideoProvider[];
};

// What the editor hands the parts inside it
const RichTextEditorContext = createContext<RichTextEditorContextValue | null>(
  null
);

/** The editor the part is in, and whether it can be edited */
const useRichTextEditor = (): RichTextEditorContextValue => {
  const context = useContext(RichTextEditorContext);
  if (!context) {
    throw new Error("A RichTextEditor part must be inside a RichTextEditor");
  }
  return context;
};

/**
 * What a selector reads from the editor, kept up to date as it changes: a
 * toolbar control's state, a count
 */
const useRichTextEditorState = <T>(
  selector: (editor: Editor) => T,
  equalityFn?: (a: T, b: T | null) => boolean
): T => {
  const { editor } = useRichTextEditor();
  return useEditorState({
    editor,
    selector: (snapshot) => selector(snapshot.editor),
    ...(equalityFn ? { equalityFn } : {})
  });
};

/**
 * Whether a control's popover is open: it closes as the editor is disabled
 * or made read-only, and stays closed after
 */
const useEditingPopover = (): [boolean, (isOpen: boolean) => void] => {
  const { isDisabled, isReadOnly } = useRichTextEditor();
  const [isOpen, setIsOpen] = useState(false);
  const isEditable = !isDisabled && !isReadOnly;
  if (isOpen && !isEditable) setIsOpen(false);

  return [isOpen && isEditable, setIsOpen];
};

export {
  RichTextEditorContext,
  useEditingPopover,
  useRichTextEditor,
  useRichTextEditorState
};
export type { RichTextEditorContextValue };
