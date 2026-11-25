import { findParentNode, type Editor } from "@tiptap/core";
import { isInTable, selectedRect } from "@tiptap/pm/tables";

const findTable = findParentNode((node) => node.type.name === "table");
const findRow = findParentNode((node) => node.type.name === "tableRow");

// Whether the table the selection is in starts with a row of headers
const hasHeaderRow = (editor: Editor): boolean =>
  findTable(editor.state.selection)?.node.firstChild?.firstChild?.type.name ===
  "tableHeader";

// Whether the selection is in the table's header row, which stays first
const isInHeaderRow = (editor: Editor): boolean => {
  const table = findTable(editor.state.selection);
  const row = findRow(editor.state.selection);
  return (
    table !== undefined && row?.pos === table.start && hasHeaderRow(editor)
  );
};

// Whether the selection spans all the table's rows, or columns: deleting
// them would leave none, which a table can't have
const spansTable = (editor: Editor, axis: "rows" | "columns"): boolean => {
  if (!isInTable(editor.state)) return false;

  const { top, bottom, left, right, map } = selectedRect(editor.state);
  return axis === "rows"
    ? top === 0 && bottom === map.height
    : left === 0 && right === map.width;
};

export { hasHeaderRow, isInHeaderRow, spansTable };
