import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BlockquoteIcon,
  BracesIcon,
  ChevronDownIcon,
  DotsIcon,
  H1Icon,
  H2Icon,
  H3Icon,
  ListIcon,
  ListNumbersIcon,
  PilcrowIcon,
  PlusIcon
} from "@terria/design-system-icons";
import type { ChainedCommands, Editor } from "@tiptap/react";
import type { Key } from "react-aria-components";
import type { ReactElement, ReactNode } from "react";
import { Button } from "../Button";
import { Dropdown } from "../Dropdown";
import { Separator } from "../Separator";
import { TooltipPrimitive } from "../Tooltip";
import {
  canFormatText,
  canStyleBlocks,
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState
} from ".";

const meta = {
  title: "RichTextEditor/Compact",
  component: RichTextEditor,
  args: { "aria-label": "Scene description", children: null }
} satisfies Meta<typeof RichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

type Choice = {
  id: string;
  label: string;
  /** Its icon, on its item, and on the menu's button while it's chosen */
  icon?: ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (chain: ChainedCommands) => ChainedCommands;
};

// A menu's trigger: its face, named in its tooltip
const MenuButton = ({
  label,
  isIconOnly,
  applies,
  children
}: {
  label: string;
  isIconOnly: boolean;
  /** Whether its menu applies to the selection */
  applies: (editor: Editor) => boolean;
  children: ReactNode;
}): ReactElement => {
  const { isDisabled, isReadOnly } = useRichTextEditor();
  const isApplicable = useRichTextEditorState(applies);
  return (
    <TooltipPrimitive>
      <Button
        variant="ghost"
        size="sm"
        isIconOnly={isIconOnly}
        aria-label={label}
        isDisabled={isDisabled || isReadOnly || !isApplicable}
      >
        {children}
      </Button>
      <TooltipPrimitive.Content>
        <TooltipPrimitive.Arrow />
        {label}
      </TooltipPrimitive.Content>
    </TooltipPrimitive>
  );
};

// A menu of the editor's commands: one choice, or any of them, ticked while
// the selection has it, or actions with nothing to tick
const CommandMenu = ({
  label,
  face,
  choices,
  selectionMode,
  isIconOnly = true,
  applies
}: {
  label: string;
  face: ReactNode;
  /** A face of only an icon, as all but the text style's menu have */
  isIconOnly?: boolean;
  /** Whether it applies to the selection: text, or text that takes formats */
  applies: (editor: Editor) => boolean;
  choices: readonly Choice[];
  selectionMode: "single" | "multiple" | "none";
}): ReactElement => {
  const { editor } = useRichTextEditor();
  const selected = useRichTextEditorState(
    (state) =>
      choices
        .filter((choice) => choice.isActive(state))
        .map((choice) => choice.id),
    (a, b) => a.join() === b?.join()
  );
  return (
    <Dropdown>
      <MenuButton label={label} isIconOnly={isIconOnly} applies={applies}>
        {face}
      </MenuButton>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={label}
          selectionMode={selectionMode}
          selectedKeys={selected}
          onAction={(key: Key) => {
            const choice = choices.find((each) => each.id === key);
            if (choice) choice.run(editor.chain().focus()).run();
          }}
        >
          {choices.map((choice) => (
            <Dropdown.Item
              key={choice.id}
              id={choice.id}
              textValue={choice.label}
            >
              {choice.icon}
              {choice.label}
              {selectionMode !== "none" && (
                <Dropdown.ItemIndicator placement="end" />
              )}
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
};

const HEADING_ICONS = {
  1: <H1Icon size="sm" aria-hidden />,
  2: <H2Icon size="sm" aria-hidden />,
  3: <H3Icon size="sm" aria-hidden />
};

const heading = (level: 1 | 2 | 3): Choice => ({
  id: `heading-${String(level)}`,
  label: `Heading ${String(level)}`,
  icon: HEADING_ICONS[level],
  isActive: (editor) => editor.isActive("heading", { level }),
  run: (chain) => chain.clearNodes().setHeading({ level })
});

// What the paragraph is, as Notion's Turn into has it: a paragraph unless it's
// a heading, a list, a quote or code. A list or a quote holds paragraphs, so
// it's found before them
const TEXT_STYLES: readonly Choice[] = [
  {
    id: "paragraph",
    label: "Paragraph",
    icon: <PilcrowIcon size="sm" aria-hidden />,
    isActive: (editor) =>
      editor.isActive("paragraph") &&
      !editor.isActive("blockquote") &&
      !editor.isActive("bulletList") &&
      !editor.isActive("orderedList"),
    run: (chain) => chain.clearNodes()
  },
  heading(1),
  heading(2),
  heading(3),
  {
    id: "bulletList",
    label: "Bulleted list",
    icon: <ListIcon size="sm" aria-hidden />,
    isActive: (editor) => editor.isActive("bulletList"),
    // A paragraph again first: a list holds paragraphs, not headings
    run: (chain) => chain.clearNodes().toggleBulletList()
  },
  {
    id: "orderedList",
    label: "Numbered list",
    icon: <ListNumbersIcon size="sm" aria-hidden />,
    isActive: (editor) => editor.isActive("orderedList"),
    run: (chain) => chain.clearNodes().toggleOrderedList()
  },
  {
    id: "blockquote",
    label: "Quote",
    icon: <BlockquoteIcon size="sm" aria-hidden />,
    isActive: (editor) => editor.isActive("blockquote"),
    run: (chain) => chain.clearNodes().toggleBlockquote()
  },
  {
    id: "codeBlock",
    label: "Code block",
    icon: <BracesIcon size="sm" aria-hidden />,
    isActive: (editor) => editor.isActive("codeBlock"),
    run: (chain) => chain.clearNodes().toggleCodeBlock()
  }
];

// What the paragraph is, shown on its button by the chosen style's icon,
// and named in its label and tooltip
const TextStyleMenu = (): ReactElement => {
  const current = useRichTextEditorState(
    (state) =>
      TEXT_STYLES.find((each) => each.isActive(state)) ?? TEXT_STYLES[0]
  );
  return (
    <CommandMenu
      label={`Text style: ${current?.label ?? "Paragraph"}`}
      face={
        <span className="tds-row tds-flex-gap-xs" aria-hidden>
          {current?.icon}
          <ChevronDownIcon size="xs" />
        </span>
      }
      choices={TEXT_STYLES}
      selectionMode="single"
      isIconOnly={false}
      applies={canStyleBlocks}
    />
  );
};

const mark = (
  name: "underline" | "strike" | "code" | "subscript" | "superscript",
  label: string
): Choice => ({
  id: name,
  label,
  isActive: (editor) => editor.isActive(name),
  run: (chain) => chain.toggleMark(name)
});

// The formats used less than bold and italic, which keep their buttons
const MORE_FORMATS: readonly Choice[] = [
  mark("underline", "Underline"),
  mark("strike", "Strikethrough"),
  mark("code", "Code"),
  mark("subscript", "Subscript"),
  mark("superscript", "Superscript")
];

// What can be inserted, each where the caret is
const INSERTS: readonly Choice[] = [
  {
    id: "table",
    label: "Table",
    isActive: () => false,
    run: (chain) => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true })
  },
  {
    id: "horizontalRule",
    label: "Divider",
    isActive: () => false,
    run: (chain) => chain.setHorizontalRule()
  }
];

const sample = `<h2>Harbour walk</h2>
<p>From the <strong>quay</strong> to the <em>lighthouse</em>, along the old tram line, past the <a href="https://example.com/ferry">ferry wharf</a>.</p>
<ul><li><p>Ferry wharf</p></li><li><p>Customs house</p></li></ul>`;

/** The editor in a narrow panel, its toolbar on one row: its
 * controls in menus where they don't need a button each, built from the
 * editor's own state and commands and the design system's Dropdown. What the
 * paragraph is, lists too, in one menu, its button showing the chosen
 * style's icon; the formats used less in another;
 * tables and dividers in a third. Bold and italic, the colours, alignment,
 * link and image keep their buttons */
export const Compact: Story = {
  // The small modal's 480px, less its padding
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 432 }}>
        <Story />
      </div>
    )
  ],
  args: { defaultValue: sample },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        <RichTextEditor.Toolbar>
          <TextStyleMenu />
          <RichTextEditor.ToolbarGroup aria-label="Text formats">
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
            <CommandMenu
              label="More formatting"
              face={<DotsIcon size="sm" aria-hidden />}
              applies={canFormatText}
              choices={MORE_FORMATS}
              selectionMode="multiple"
            />
          </RichTextEditor.ToolbarGroup>
          <RichTextEditor.TextColor />
          <RichTextEditor.HighlightColor />
          <RichTextEditor.Alignment />
          <RichTextEditor.Link />
          <RichTextEditor.Image />
          <CommandMenu
            label="Insert"
            face={<PlusIcon size="sm" aria-hidden />}
            applies={canStyleBlocks}
            choices={INSERTS}
            selectionMode="none"
          />
        </RichTextEditor.Toolbar>
        <RichTextEditor.Content />
        <RichTextEditor.LinkMenu />
        <RichTextEditor.TableMenu />
        <RichTextEditor.ImageMenu />
      </RichTextEditor.Shell>
    </RichTextEditor>
  )
};

/** The editor at the width TerriaJS's scene editor gives it, the medium
 * modal's 640px less its padding: the same menus, with room on one row for
 * underline, a video, and separators between the groups */
export const SceneEditorWidth: Story = {
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 592 }}>
        <Story />
      </div>
    )
  ],
  args: { defaultValue: sample },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        <RichTextEditor.Toolbar>
          <TextStyleMenu />
          <Separator />
          <RichTextEditor.ToolbarGroup aria-label="Text formats">
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
            <RichTextEditor.ToggleButton command="underline" />
            <CommandMenu
              label="More formatting"
              face={<DotsIcon size="sm" aria-hidden />}
              applies={canFormatText}
              choices={MORE_FORMATS.filter(({ id }) => id !== "underline")}
              selectionMode="multiple"
            />
          </RichTextEditor.ToolbarGroup>
          <Separator />
          <RichTextEditor.TextColor />
          <RichTextEditor.HighlightColor />
          <RichTextEditor.Alignment />
          <Separator />
          <RichTextEditor.Link />
          <RichTextEditor.Image />
          <RichTextEditor.Video />
          <CommandMenu
            label="Insert"
            face={<PlusIcon size="sm" aria-hidden />}
            applies={canStyleBlocks}
            choices={INSERTS}
            selectionMode="none"
          />
        </RichTextEditor.Toolbar>
        <RichTextEditor.Content />
        <RichTextEditor.LinkMenu />
        <RichTextEditor.TableMenu />
        <RichTextEditor.ImageMenu />
        <RichTextEditor.VideoMenu />
      </RichTextEditor.Shell>
    </RichTextEditor>
  )
};
