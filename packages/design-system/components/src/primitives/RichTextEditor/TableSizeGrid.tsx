import { useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";

// The most rows and columns the grid offers
const GRID_SIZE = 8;

type Size = { rows: number; columns: number };

const clamp = (value: number): number =>
  Math.min(GRID_SIZE, Math.max(1, value));

const MOVES: Record<string, (size: Size) => Size> = {
  ArrowRight: ({ rows, columns }) => ({ rows, columns: clamp(columns + 1) }),
  ArrowLeft: ({ rows, columns }) => ({ rows, columns: clamp(columns - 1) }),
  ArrowDown: ({ rows, columns }) => ({ rows: clamp(rows + 1), columns }),
  ArrowUp: ({ rows, columns }) => ({ rows: clamp(rows - 1), columns })
};

type TableSizeGridProps = {
  /** Given the size picked: a cell's rows and columns, from the first */
  onPick: (size: Size) => void;
};

/**
 * A table's size, drawn on a grid: the cells up to the one the pointer or
 * the focus is on are the table, named under it. One tab stop, the arrow
 * keys moving between its cells; a click or Enter picks the size
 */
const TableSizeGrid = ({ onPick }: TableSizeGridProps): ReactElement => {
  const strings = useLocalizedStrings();
  const [size, setSize] = useState<Size>({ rows: 1, columns: 1 });
  const cellsRef = useRef(new Map<string, HTMLButtonElement>());
  const nameOf = ({ rows, columns }: Size): string =>
    strings.format("richTextEditor.tableSize", { rows, columns });
  const keyOf = ({ rows, columns }: Size): string =>
    `${String(rows)}:${String(columns)}`;

  const onKeyDown = (event: KeyboardEvent): void => {
    const move = MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    const next = move(size);
    setSize(next);
    cellsRef.current.get(keyOf(next))?.focus();
  };

  return (
    <div className="tds-stack tds-flex-gap-sm">
      <div
        role="grid"
        // Its cells are its tab stop; it's focused only through them
        tabIndex={-1}
        aria-label={strings.format("richTextEditor.tableSizeGrid")}
        data-tds="rich-text-editor-table-size"
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: GRID_SIZE }, (_, row) => (
          <div role="row" key={row}>
            {Array.from({ length: GRID_SIZE }, (_, column) => {
              const cell = { rows: row + 1, columns: column + 1 };
              const isCurrent =
                cell.rows === size.rows && cell.columns === size.columns;
              return (
                <button
                  key={column}
                  type="button"
                  role="gridcell"
                  aria-label={nameOf(cell)}
                  data-tds-selected={
                    cell.rows <= size.rows && cell.columns <= size.columns
                      ? ""
                      : undefined
                  }
                  // The grid's one tab stop is the cell its size ends at
                  tabIndex={isCurrent ? 0 : -1}
                  // eslint-disable-next-line jsx-a11y/no-autofocus -- Only once the user has opened the grid, to pick the size they opened it for
                  autoFocus={cell.rows === 1 && cell.columns === 1}
                  ref={(element) => {
                    if (element) cellsRef.current.set(keyOf(cell), element);
                    else cellsRef.current.delete(keyOf(cell));
                  }}
                  onPointerEnter={() => {
                    setSize(cell);
                  }}
                  onFocus={() => {
                    setSize(cell);
                  }}
                  onClick={() => {
                    onPick(cell);
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <p aria-hidden className="tds-body-xs">
        {nameOf(size)}
      </p>
    </div>
  );
};

export { TableSizeGrid };
export type { TableSizeGridProps };
