import type { BubbleMenuProps } from "@tiptap/react/menus";
import { useMemo } from "react";
import { useRichTextEditorState } from "./RichTextEditorContext";

type MenuOptions = NonNullable<BubbleMenuProps["options"]>;

/**
 * Where a menu by a link, a table, an image or a video goes: under it, and
 * within the text's bounds. Placed in the text's scrolling element, it
 * scrolls with what it's by, and out of view with it. That element is there
 * once the editor's mounted
 */
const useMenuOptions = (): MenuOptions => {
  const scroller = useRichTextEditorState((editor) =>
    editor.isInitialized
      ? editor.view.dom.closest<HTMLElement>(
          '[data-tds="rich-text-editor-content"]'
        )
      : null
  );

  return useMemo(
    () =>
      scroller
        ? {
            placement: "bottom-start",
            scrollTarget: scroller,
            flip: { boundary: scroller },
            shift: { boundary: scroller, padding: 8 }
          }
        : { placement: "bottom-start" },
    [scroller]
  );
};

export { useMenuOptions };
