import { Extension } from "@tiptap/core";
import { isInHeaderRow } from "./tableState";

/**
 * Adds rows and columns beside the caret's cell, as Confluence does:
 * Ctrl-Alt and an arrow, the way the row or column goes. No row goes above a
 * header row
 */
const TableShortcuts = Extension.create({
  name: "tableShortcuts",

  addKeyboardShortcuts() {
    const inTable = (): boolean => this.editor.isActive("table");
    return {
      "Ctrl-Alt-ArrowRight": () =>
        inTable() && this.editor.commands.addColumnAfter(),
      "Ctrl-Alt-ArrowLeft": () =>
        inTable() && this.editor.commands.addColumnBefore(),
      "Ctrl-Alt-ArrowDown": () =>
        inTable() && this.editor.commands.addRowAfter(),
      // Handled in a header row too, so the arrow doesn't move the caret
      "Ctrl-Alt-ArrowUp": () =>
        inTable() &&
        (isInHeaderRow(this.editor) || this.editor.commands.addRowBefore())
    };
  }
});

export { TableShortcuts };
