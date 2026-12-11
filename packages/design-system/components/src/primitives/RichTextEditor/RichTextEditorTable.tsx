import {
  ColumnInsertLeftIcon,
  ColumnInsertRightIcon,
  ColumnRemoveIcon,
  RowInsertBottomIcon,
  RowInsertTopIcon,
  RowRemoveIcon,
  TableIcon,
  TableOffIcon,
  TableRowIcon
} from "@terria/design-system-icons";
import type { ChainedCommands, Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import type { ReactElement, ReactNode } from "react";
import type { LocalizedStringKey } from "../../i18n/strings";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { Button } from "../Button";
import { Popover } from "../Popover";
import { Separator } from "../Separator";
import { ToggleButton } from "../ToggleButton";
import { Toolbar } from "../Toolbar";
import { Kbd, type KbdKey } from "../Kbd";
import {
  useEditingPopover,
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import { useMenuOptions } from "./menuOptions";
import { Tip, type ToolbarButtonProps } from "./RichTextEditorToolbar";
import { TableSizeGrid } from "./TableSizeGrid";
import { canStyleBlocks } from "./selectionState";
import { hasHeaderRow, isInHeaderRow, spansTable } from "./tableState";

// The table the selection is in, on the page, for its menu to sit by
const tableElementOf = (editor: Editor): HTMLElement | null => {
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest("table") ?? null;
};

type RichTextEditorTableProps = Omit<ToolbarButtonProps, "children">;

// Inserts a table of the size drawn on its grid, its first row a header
// row, wherever a table can go
const RichTextEditorTable = ({
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorTableProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const canInsert = useRichTextEditorState(
    (current) =>
      canStyleBlocks(current) &&
      current.can().insertTable({ rows: 3, cols: 3, withHeaderRow: true })
  );
  const name = ariaLabel ?? strings.format("richTextEditor.table");
  const [isOpen, setIsOpen] = useEditingPopover();

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Tip label={tooltip ?? name}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isDisabled={isDisabled || isReadOnly || !canInsert}
        >
          <TableIcon size="sm" />
        </Button>
      </Tip>
      <Popover.Content placement="bottom">
        <Popover.Dialog aria-label={name}>
          <TableSizeGrid
            onPick={({ rows, columns }) => {
              editor
                .chain()
                .focus()
                .insertTable({ rows, cols: columns, withHeaderRow: true })
                .run();
              setIsOpen(false);
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

RichTextEditorTable.displayName = "RichTextEditor.Table";

// The names aria-keyshortcuts gives the shortcuts' keys
const KEY_NAMES: Partial<Record<KbdKey, string>> = {
  ctrl: "Control",
  alt: "Alt",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight"
};

type TableAction = {
  labelKey: LocalizedStringKey;
  icon: ReactNode;
  run: (chain: ChainedCommands) => ChainedCommands;
  /** Where it can't run */
  isDisabled?: (editor: Editor) => boolean;
  /** Its keyboard shortcut, named in its tooltip */
  shortcut?: readonly KbdKey[];
};

// What the table menu does, in its groups: rows, then columns
const ROW_ACTIONS: readonly TableAction[] = [
  {
    labelKey: "richTextEditor.addRowBefore",
    shortcut: ["ctrl", "alt", "up"],
    icon: <RowInsertTopIcon size="sm" />,
    run: (chain) => chain.addRowBefore(),
    // A row above the header row would come before it
    isDisabled: isInHeaderRow
  },
  {
    labelKey: "richTextEditor.addRowAfter",
    shortcut: ["ctrl", "alt", "down"],
    icon: <RowInsertBottomIcon size="sm" />,
    run: (chain) => chain.addRowAfter()
  },
  {
    labelKey: "richTextEditor.deleteRow",
    icon: <RowRemoveIcon size="sm" />,
    run: (chain) => chain.deleteRow(),
    // A table keeps its last row and column. Tiptap's can() doesn't check
    isDisabled: (editor) => spansTable(editor, "rows")
  }
];

const COLUMN_ACTIONS: readonly TableAction[] = [
  {
    labelKey: "richTextEditor.addColumnBefore",
    shortcut: ["ctrl", "alt", "left"],
    icon: <ColumnInsertLeftIcon size="sm" />,
    run: (chain) => chain.addColumnBefore()
  },
  {
    labelKey: "richTextEditor.addColumnAfter",
    shortcut: ["ctrl", "alt", "right"],
    icon: <ColumnInsertRightIcon size="sm" />,
    run: (chain) => chain.addColumnAfter()
  },
  {
    labelKey: "richTextEditor.deleteColumn",
    icon: <ColumnRemoveIcon size="sm" />,
    run: (chain) => chain.deleteColumn(),
    isDisabled: (editor) => spansTable(editor, "columns")
  }
];

const ActionButton = ({
  labelKey,
  icon,
  run,
  isDisabled,
  shortcut
}: TableAction): ReactElement => {
  const { editor } = useRichTextEditor();
  const isActionDisabled = useRichTextEditorState(
    (current) => isDisabled?.(current) ?? false
  );
  const strings = useLocalizedStrings();
  const label = strings.format(labelKey);
  return (
    <Tip
      label={
        shortcut ? (
          <span className="tds-row tds-flex-gap-sm">
            {label}
            <Kbd>
              {shortcut.map((key) => (
                <Kbd.Abbr key={key} keyValue={key} />
              ))}
            </Kbd>
          </span>
        ) : (
          label
        )
      }
    >
      <Button
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={label}
        aria-keyshortcuts={shortcut
          ?.map((key) => KEY_NAMES[key] ?? key)
          .join("+")}
        isDisabled={isActionDisabled}
        onPress={() => {
          run(editor.chain().focus()).run();
        }}
      >
        {icon}
      </Button>
    </Tip>
  );
};

// What can be done with the table the caret is in: rows and columns added
// beside its cell or deleted, its header row turned on or off, or the table
// deleted
const TableMenuContent = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const isHeaderRow = useRichTextEditorState(hasHeaderRow);
  const headerRow = strings.format("richTextEditor.headerRow");
  const deleteTable = strings.format("richTextEditor.deleteTable");

  return (
    <Toolbar
      aria-label={strings.format("richTextEditor.tableOptions")}
      data-tds-rich-text-editor-toolbar
    >
      {ROW_ACTIONS.map((action) => (
        <ActionButton key={action.labelKey} {...action} />
      ))}
      <Separator />
      {COLUMN_ACTIONS.map((action) => (
        <ActionButton key={action.labelKey} {...action} />
      ))}
      <Separator />
      <Tip label={headerRow}>
        <ToggleButton
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={headerRow}
          isSelected={isHeaderRow}
          onChange={() => {
            editor.chain().focus().toggleHeaderRow().run();
          }}
        >
          <TableRowIcon size="sm" />
        </ToggleButton>
      </Tip>
      <Separator />
      <Tip label={deleteTable}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={deleteTable}
          onPress={() => {
            editor.chain().focus().deleteTable().run();
          }}
        >
          <TableOffIcon size="sm" />
        </Button>
      </Tip>
    </Toolbar>
  );
};

// Floats under the table the caret is in, as long as the text can be edited
const RichTextEditorTableMenu = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const menuOptions = useMenuOptions();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="richTextEditorTableMenu"
      shouldShow={({ editor: current, element }) =>
        !current.isDestroyed &&
        current.isEditable &&
        current.isActive("table") &&
        (current.view.hasFocus() || element.contains(document.activeElement))
      }
      getReferencedVirtualElement={() => {
        const table = tableElementOf(editor);
        return table
          ? { getBoundingClientRect: () => table.getBoundingClientRect() }
          : null;
      }}
      options={menuOptions}
      data-tds="rich-text-editor-table-menu"
    >
      <TableMenuContent />
    </BubbleMenu>
  );
};

RichTextEditorTableMenu.displayName = "RichTextEditor.TableMenu";

export { RichTextEditorTable, RichTextEditorTableMenu };
export type { RichTextEditorTableProps };
