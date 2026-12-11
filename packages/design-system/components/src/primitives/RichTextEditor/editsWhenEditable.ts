import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

// Marks a change the app makes, as its controlled value, not one from the
// editor's controls
const FROM_VALUE = "richTextEditorValue";

/**
 * The text changes only while it can be edited, whichever control asks:
 * Tiptap's commands don't check, and a menu or form open as the editor was
 * disabled or made read-only would still change it. The app's own value
 * still replaces it
 */
const EditsWhenEditable = Extension.create({
  name: "editsWhenEditable",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("editsWhenEditable"),
        filterTransaction: (transaction) =>
          this.editor.isEditable ||
          !transaction.docChanged ||
          transaction.getMeta(FROM_VALUE) === true
      })
    ];
  }
});

export { EditsWhenEditable, FROM_VALUE };
