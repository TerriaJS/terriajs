import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { createContext, useContext } from "react";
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

export { RichTextEditorContext, useRichTextEditor, useRichTextEditorState };
export type { RichTextEditorContextValue };
