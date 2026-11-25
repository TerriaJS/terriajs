import { ChevronDownIcon, PilcrowIcon } from "@terria/design-system-icons";
import type { ChainedCommands, Editor } from "@tiptap/react";
import type { ReactElement, ReactNode } from "react";
import type { Key } from "react-aria-components";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { Button } from "../Button";
import { Dropdown } from "../Dropdown";
import {
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import {
  ACTIONS,
  COMMANDS,
  type RichTextEditorAction,
  type RichTextEditorCommand
} from "./commands";
import { Tip } from "./RichTextEditorToolbar";
import { canStyleBlocks } from "./selectionState";

type MenuButtonProps = {
  label: string;
  isDisabled: boolean;
  /** Text beside its icon, as the text style's chevron is */
  hasText?: boolean;
  children: ReactNode;
};

// A menu's trigger, named in its tooltip
const MenuButton = ({
  label,
  isDisabled,
  hasText = false,
  children
}: MenuButtonProps): ReactElement => (
  <Tip label={label}>
    <Button
      variant="ghost"
      size="sm"
      isIconOnly={!hasText}
      aria-label={label}
      isDisabled={isDisabled}
    >
      {children}
    </Button>
  </Tip>
);

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

const HEADING_COMMANDS = {
  1: "heading-1",
  2: "heading-2",
  3: "heading-3",
  4: "heading-4",
  5: "heading-5",
  6: "heading-6"
} satisfies Record<HeadingLevel, RichTextEditorCommand>;

type TextStyle = {
  id: string;
  label: string;
  icon: ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (chain: ChainedCommands) => ChainedCommands;
};

// A paragraph again first, then the style: a list holds paragraphs, not
// headings, and the style picked again stays
const styleOf = (
  command: RichTextEditorCommand,
  strings: ReturnType<typeof useLocalizedStrings>
): TextStyle => {
  const { label, icon, isActive, run } = COMMANDS[command];
  return {
    id: command,
    label: label(strings),
    icon,
    isActive,
    run: (chain) => run(chain.clearNodes())
  };
};

// What a paragraph is, as Notion's Turn into has it: a paragraph unless it's
// a heading, a list, a quote or code. A list or a quote holds paragraphs, so
// they're found before it
const textStylesOf = (
  headings: readonly HeadingLevel[],
  strings: ReturnType<typeof useLocalizedStrings>
): readonly TextStyle[] => [
  {
    id: "paragraph",
    label: strings.format("richTextEditor.paragraph"),
    icon: <PilcrowIcon size="sm" />,
    isActive: (editor) =>
      editor.isActive("paragraph") &&
      !editor.isActive("blockquote") &&
      !editor.isActive("bulletList") &&
      !editor.isActive("orderedList"),
    run: (chain) => chain.clearNodes()
  },
  ...headings.map((level) => styleOf(HEADING_COMMANDS[level], strings)),
  styleOf("bulletList", strings),
  styleOf("orderedList", strings),
  styleOf("blockquote", strings),
  styleOf("codeBlock", strings)
];

const DEFAULT_HEADINGS: readonly HeadingLevel[] = [1, 2, 3, 4];

type RichTextEditorTextStyleProps = {
  /** The headings it offers, 1 to 4 unless it's given others: where the
   * text has a title of its own, from 2 */
  headings?: readonly HeadingLevel[];
};

// What the paragraph is, in one menu: its button shows the style's icon, and
// names it
const RichTextEditorTextStyle = ({
  headings = DEFAULT_HEADINGS
}: RichTextEditorTextStyleProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const styles = textStylesOf(headings, strings);
  const currentId = useRichTextEditorState(
    (state) => styles.find((each) => each.isActive(state))?.id
  );
  const applies = useRichTextEditorState(canStyleBlocks);
  const current = styles.find((each) => each.id === currentId) ?? styles[0];
  const label = strings.format("richTextEditor.textStyle", {
    style: current?.label ?? ""
  });

  return (
    <Dropdown>
      <MenuButton
        label={label}
        isDisabled={isDisabled || isReadOnly || !applies}
        hasText
      >
        <span className="tds-row tds-flex-gap-xs" aria-hidden>
          {current?.icon}
          <ChevronDownIcon size="xs" />
        </span>
      </MenuButton>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={strings.format("richTextEditor.textStyles")}
          selectionMode="single"
          selectedKeys={currentId ? [currentId] : []}
          onAction={(key: Key) => {
            const style = styles.find((each) => each.id === key);
            if (style) style.run(editor.chain().focus()).run();
          }}
        >
          {styles.map((style) => (
            <Dropdown.Item key={style.id} id={style.id} textValue={style.label}>
              {style.icon}
              {style.label}
              <Dropdown.ItemIndicator placement="end" />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
};

RichTextEditorTextStyle.displayName = "RichTextEditor.TextStyle";

type RichTextEditorCommandMenuProps = {
  "aria-label": string;
  /** Its button's face */
  icon: ReactNode;
  /** Formats and blocks, ticked while the selection has them, then actions */
  items: readonly (RichTextEditorCommand | RichTextEditorAction)[];
};

const isCommand = (key: string): key is RichTextEditorCommand =>
  key in COMMANDS;

// The toolbar's commands in a menu, for where there's no room for a button
// each: its formats ticked while the selection has them, its actions after
const RichTextEditorCommandMenu = ({
  "aria-label": label,
  icon,
  items
}: RichTextEditorCommandMenuProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const commands = items.filter(isCommand);
  const actions = items.filter(
    (key): key is RichTextEditorAction => !isCommand(key)
  );
  const state = useRichTextEditorState(
    (current) => ({
      selected: commands.filter((key) => COMMANDS[key].isActive(current)),
      disabled: [
        ...commands.filter((key) => !COMMANDS[key].canApply(current)),
        ...actions.filter((key) => !ACTIONS[key].canRun(current))
      ]
    }),
    (a, b) =>
      a.selected.join() === b?.selected.join() &&
      a.disabled.join() === b.disabled.join()
  );
  const hasNothingToRun = state.disabled.length === items.length;

  return (
    <Dropdown>
      <MenuButton
        label={label}
        isDisabled={isDisabled || isReadOnly || hasNothingToRun}
      >
        {icon}
      </MenuButton>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={label}
          disabledKeys={state.disabled}
          onAction={(key: Key) => {
            const name = String(key);
            const { run } = isCommand(name)
              ? COMMANDS[name]
              : ACTIONS[name as RichTextEditorAction];
            run(editor.chain().focus()).run();
          }}
        >
          {commands.length > 0 && (
            <Dropdown.Section
              aria-label={label}
              selectionMode="multiple"
              selectedKeys={state.selected}
              // A format's applied: the menu's done with
              shouldCloseOnSelect
            >
              {commands.map((key) => {
                const name = COMMANDS[key].label(strings);
                return (
                  <Dropdown.Item key={key} id={key} textValue={name}>
                    {COMMANDS[key].icon}
                    {name}
                    <Dropdown.ItemIndicator placement="end" />
                  </Dropdown.Item>
                );
              })}
            </Dropdown.Section>
          )}
          {actions.length > 0 && (
            <Dropdown.Section aria-label={label}>
              {actions.map((key) => {
                const name = ACTIONS[key].label(strings);
                return (
                  <Dropdown.Item key={key} id={key} textValue={name}>
                    {ACTIONS[key].icon}
                    {name}
                  </Dropdown.Item>
                );
              })}
            </Dropdown.Section>
          )}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
};

RichTextEditorCommandMenu.displayName = "RichTextEditor.CommandMenu";

export { RichTextEditorCommandMenu, RichTextEditorTextStyle };
export type {
  HeadingLevel,
  RichTextEditorCommandMenuProps,
  RichTextEditorTextStyleProps
};
