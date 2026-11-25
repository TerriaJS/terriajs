import {
  AlignCenterIcon,
  AlignLeftJustifiedIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowBackUpIcon,
  ArrowForwardUpIcon,
  BlockquoteIcon,
  BoldIcon,
  BracesIcon,
  ClearFormattingIcon,
  CodeIcon,
  H1Icon,
  H2Icon,
  H3Icon,
  H4Icon,
  HighlightIcon,
  ItalicIcon,
  ListIcon,
  ListNumbersIcon,
  StrikethroughIcon,
  SubscriptIcon,
  SuperscriptIcon,
  TextColorIcon,
  TrashIcon,
  UnderlineIcon
} from "@terria/design-system-icons";
import type { ChainedCommands, Editor } from "@tiptap/react";
import { useState, type ReactElement, type ReactNode } from "react";
import {
  Group as AriaGroup,
  type GroupProps as AriaGroupProps
} from "react-aria-components/Group";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import type { LocalizedStringKey } from "../../i18n/strings";
import { ToggleButton as AriaToggleButton } from "react-aria-components/ToggleButton";
import { Button } from "../Button";
import { ColorSwatchPicker } from "../ColorSwatchPicker";
import { Dropdown } from "../Dropdown";
import { Popover } from "../Popover";
import { Separator } from "../Separator";
import { ToggleButton } from "../ToggleButton";
import { Toolbar, type ToolbarProps } from "../Toolbar";
import { TooltipPrimitive } from "../Tooltip";
import {
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import { isEmpty } from "./isEmpty";
import { canAlign, canFormatText, canStyleBlocks } from "./selectionState";

type Command = {
  label: (strings: ReturnType<typeof useLocalizedStrings>) => string;
  icon: ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (chain: ChainedCommands) => ChainedCommands;
  /** Whether it applies to the selection */
  canApply: (editor: Editor) => boolean;
};

const mark = (
  name:
    | "bold"
    | "italic"
    | "underline"
    | "strike"
    | "code"
    | "subscript"
    | "superscript",
  key: LocalizedStringKey,
  icon: ReactNode
): Command => ({
  label: (strings) => strings.format(key),
  icon,
  isActive: (editor) => editor.isActive(name),
  run: (chain) => chain.toggleMark(name),
  canApply: canFormatText
});

const HEADING_ICONS = {
  1: <H1Icon size="sm" />,
  2: <H2Icon size="sm" />,
  3: <H3Icon size="sm" />,
  4: <H4Icon size="sm" />
};

const heading = (level: 1 | 2 | 3 | 4): Command => ({
  label: (strings) => strings.format("richTextEditor.heading", { level }),
  icon: HEADING_ICONS[level],
  isActive: (editor) => editor.isActive("heading", { level }),
  run: (chain) => chain.toggleHeading({ level }),
  canApply: canStyleBlocks
});

type Alignment = "left" | "center" | "right" | "justify";

const ALIGNMENTS = {
  left: {
    key: "richTextEditor.alignLeft",
    icon: <AlignLeftIcon size="sm" />
  },
  center: {
    key: "richTextEditor.alignCenter",
    icon: <AlignCenterIcon size="sm" />
  },
  right: {
    key: "richTextEditor.alignRight",
    icon: <AlignRightIcon size="sm" />
  },
  justify: {
    key: "richTextEditor.alignJustify",
    icon: <AlignLeftJustifiedIcon size="sm" />
  }
} satisfies Record<Alignment, { key: LocalizedStringKey; icon: ReactNode }>;

const ALIGNMENT_ORDER: readonly Alignment[] = [
  "left",
  "center",
  "right",
  "justify"
];

// The selection's alignment; left unless it's set otherwise
const alignmentOf = (editor: Editor): Alignment =>
  ALIGNMENT_ORDER.find(
    (alignment) =>
      alignment !== "left" && editor.isActive({ textAlign: alignment })
  ) ?? "left";

// Aligns the selected image, or the paragraphs and headings the selection
// is in. Left is where they are without an alignment
const setAlignment = (
  chain: ChainedCommands,
  alignment: Alignment
): ChainedCommands =>
  chain.command(({ editor, commands }) => {
    if (editor.isActive("image")) {
      return commands.updateAttributes("image", {
        textAlign: alignment === "left" ? null : alignment
      });
    }
    if (alignment === "left") return commands.unsetTextAlign();
    return commands.setTextAlign(alignment);
  });

// Aligning as it is already sets it back to the start
const align = (alignment: Alignment): Command => ({
  label: (strings) => strings.format(ALIGNMENTS[alignment].key),
  icon: ALIGNMENTS[alignment].icon,
  isActive: (editor) => alignmentOf(editor) === alignment,
  run: (chain) =>
    chain.command(({ editor, chain: next }) =>
      setAlignment(
        next(),
        alignment !== "left" && alignmentOf(editor) === alignment
          ? "left"
          : alignment
      ).run()
    ),
  canApply: canAlign
});

// The formats and blocks a toggle button turns on and off
const COMMANDS = {
  bold: mark("bold", "richTextEditor.bold", <BoldIcon size="sm" />),
  italic: mark("italic", "richTextEditor.italic", <ItalicIcon size="sm" />),
  underline: mark(
    "underline",
    "richTextEditor.underline",
    <UnderlineIcon size="sm" />
  ),
  strike: mark(
    "strike",
    "richTextEditor.strike",
    <StrikethroughIcon size="sm" />
  ),
  code: mark("code", "richTextEditor.code", <CodeIcon size="sm" />),
  subscript: mark(
    "subscript",
    "richTextEditor.subscript",
    <SubscriptIcon size="sm" />
  ),
  superscript: mark(
    "superscript",
    "richTextEditor.superscript",
    <SuperscriptIcon size="sm" />
  ),
  blockquote: {
    label: (strings) => strings.format("richTextEditor.blockquote"),
    icon: <BlockquoteIcon size="sm" />,
    isActive: (editor) => editor.isActive("blockquote"),
    run: (chain) => chain.toggleBlockquote(),
    canApply: canStyleBlocks
  },
  bulletList: {
    label: (strings) => strings.format("richTextEditor.bulletList"),
    icon: <ListIcon size="sm" />,
    isActive: (editor) => editor.isActive("bulletList"),
    run: (chain) => chain.toggleBulletList(),
    canApply: canStyleBlocks
  },
  orderedList: {
    label: (strings) => strings.format("richTextEditor.orderedList"),
    icon: <ListNumbersIcon size="sm" />,
    isActive: (editor) => editor.isActive("orderedList"),
    run: (chain) => chain.toggleOrderedList(),
    canApply: canStyleBlocks
  },
  codeBlock: {
    label: (strings) => strings.format("richTextEditor.codeBlock"),
    icon: <BracesIcon size="sm" />,
    isActive: (editor) => editor.isActive("codeBlock"),
    run: (chain) => chain.toggleCodeBlock(),
    canApply: canStyleBlocks
  },
  "heading-1": heading(1),
  "heading-2": heading(2),
  "heading-3": heading(3),
  "heading-4": heading(4),
  "align-left": align("left"),
  "align-center": align("center"),
  "align-right": align("right"),
  "align-justify": align("justify")
} satisfies Record<string, Command>;

type RichTextEditorCommand = keyof typeof COMMANDS;

type Action = {
  label: (strings: ReturnType<typeof useLocalizedStrings>) => string;
  icon: ReactNode;
  canRun: (editor: Editor) => boolean;
  run: (chain: ChainedCommands) => ChainedCommands;
};

// What an action button does, and when it can
const ACTIONS = {
  undo: {
    label: (strings) => strings.format("richTextEditor.undo"),
    icon: <ArrowBackUpIcon size="sm" />,
    canRun: (editor) => editor.can().undo(),
    run: (chain) => chain.undo()
  },
  redo: {
    label: (strings) => strings.format("richTextEditor.redo"),
    icon: <ArrowForwardUpIcon size="sm" />,
    canRun: (editor) => editor.can().redo(),
    run: (chain) => chain.redo()
  },
  clearFormatting: {
    label: (strings) => strings.format("richTextEditor.clearFormatting"),
    icon: <ClearFormattingIcon size="sm" />,
    canRun: (editor) => !isEmpty(editor) && canStyleBlocks(editor),
    run: (chain) => chain.unsetAllMarks().clearNodes()
  },
  clearContent: {
    label: (strings) => strings.format("richTextEditor.clearContent"),
    icon: <TrashIcon size="sm" />,
    canRun: (editor) => !isEmpty(editor),
    run: (chain) => chain.clearContent(true)
  }
} satisfies Record<string, Action>;

type RichTextEditorAction = keyof typeof ACTIONS;

// A control named in its tooltip, as its face is an icon
const Tip = ({
  label,
  children
}: {
  label: ReactNode;
  children: ReactNode;
}): ReactElement => (
  <TooltipPrimitive>
    {children}
    <TooltipPrimitive.Content>
      <TooltipPrimitive.Arrow />
      {label}
    </TooltipPrimitive.Content>
  </TooltipPrimitive>
);

type RichTextEditorToolbarProps = ToolbarProps;

// The editor's controls, one tab stop with arrow keys between them
const RichTextEditorToolbar = ({
  "aria-label": ariaLabel,
  ...props
}: RichTextEditorToolbarProps): ReactElement => {
  const strings = useLocalizedStrings();
  return (
    <Toolbar
      aria-label={
        ariaLabel ??
        (props["aria-labelledby"]
          ? undefined
          : strings.format("richTextEditor.toolbar"))
      }
      {...props}
      data-tds-rich-text-editor-toolbar
    />
  );
};

RichTextEditorToolbar.displayName = "RichTextEditor.Toolbar";

type RichTextEditorToolbarGroupProps = AriaGroupProps;

// Related controls, named for assistive technology
const RichTextEditorToolbarGroup = (
  props: RichTextEditorToolbarGroupProps
): ReactElement => (
  <AriaGroup {...props} data-tds="rich-text-editor-toolbar-group" />
);

RichTextEditorToolbarGroup.displayName = "RichTextEditor.ToolbarGroup";

type ToolbarButtonProps = {
  "aria-label"?: string;
  /** Its tooltip, its label unless it's given */
  tooltip?: ReactNode;
  /** Its icon, in place of its own */
  children?: ReactNode;
};

type RichTextEditorToggleButtonProps = ToolbarButtonProps & {
  command: RichTextEditorCommand;
};

// Turns a format or a block on and off, pressed while the selection has it
const RichTextEditorToggleButton = ({
  command,
  "aria-label": ariaLabel,
  tooltip,
  children
}: RichTextEditorToggleButtonProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const { isActive, run, label, icon, canApply } = COMMANDS[command];
  const isSelected = useRichTextEditorState(isActive);
  const applies = useRichTextEditorState(canApply);
  const name = ariaLabel ?? label(strings);

  return (
    <Tip label={tooltip ?? name}>
      <ToggleButton
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={name}
        isSelected={isSelected}
        isDisabled={isDisabled || isReadOnly || !applies}
        onChange={() => run(editor.chain().focus()).run()}
        data-tds-rich-text-editor-command={command}
      >
        {children ?? icon}
      </ToggleButton>
    </Tip>
  );
};

RichTextEditorToggleButton.displayName = "RichTextEditor.ToggleButton";

type RichTextEditorActionButtonProps = ToolbarButtonProps & {
  action: RichTextEditorAction;
};

// Undoes, redoes or clears, whenever there's something to
const RichTextEditorActionButton = ({
  action,
  "aria-label": ariaLabel,
  tooltip,
  children
}: RichTextEditorActionButtonProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const { canRun, run, label, icon } = ACTIONS[action];
  const isRunnable = useRichTextEditorState(canRun);
  const name = ariaLabel ?? label(strings);

  return (
    <Tip label={tooltip ?? name}>
      <Button
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={name}
        isDisabled={isDisabled || isReadOnly || !isRunnable}
        onPress={() => run(editor.chain().focus()).run()}
        data-tds-rich-text-editor-action={action}
      >
        {children ?? icon}
      </Button>
    </Tip>
  );
};

RichTextEditorActionButton.displayName = "RichTextEditor.ActionButton";

type RichTextEditorCommandButtonProps = Omit<
  ToolbarButtonProps,
  "aria-label"
> & {
  "aria-label": string;
  /** Runs on press; the editor is focused first */
  onCommand: (editor: Editor) => void;
  /** Pressed while it is, as a toggle button */
  isActive?: boolean | ((editor: Editor) => boolean);
  isDisabled?: boolean | ((editor: Editor) => boolean);
  children: ReactNode;
};

const resolve = (
  value: boolean | ((editor: Editor) => boolean) | undefined,
  editor: Editor
): boolean | undefined => (typeof value === "function" ? value(editor) : value);

// A control of the app's own, on the editor: a command its extensions add
const RichTextEditorCommandButton = ({
  onCommand,
  isActive,
  isDisabled: isCommandDisabled,
  "aria-label": ariaLabel,
  tooltip,
  children
}: RichTextEditorCommandButtonProps): ReactElement => {
  const {
    editor,
    isDisabled: isEditorDisabled,
    isReadOnly
  } = useRichTextEditor();
  const state = useRichTextEditorState(
    (current) => ({
      isActive: resolve(isActive, current),
      isDisabled: resolve(isCommandDisabled, current) ?? false
    }),
    (a, b) => a.isActive === b?.isActive && a.isDisabled === b?.isDisabled
  );
  const isDisabled = isEditorDisabled || isReadOnly || state.isDisabled;
  const press = (): void => {
    editor.commands.focus();
    onCommand(editor);
  };

  // A toggle while it says whether it's active, a plain button otherwise
  const control =
    state.isActive === undefined ? (
      <Button
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={ariaLabel}
        isDisabled={isDisabled}
        onPress={press}
      >
        {children}
      </Button>
    ) : (
      <ToggleButton
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={ariaLabel}
        isSelected={state.isActive}
        isDisabled={isDisabled}
        onChange={press}
      >
        {children}
      </ToggleButton>
    );

  return <Tip label={tooltip ?? ariaLabel}>{control}</Tip>;
};

RichTextEditorCommandButton.displayName = "RichTextEditor.CommandButton";

// Grey and six hues; black or white, as the theme's text is, is the default
const TEXT_COLORS = [
  "#7E8C8D",
  "#E03E2D",
  "#E67E23",
  "#F1C40F",
  "#2DC26B",
  "#3598DB",
  "#B96AD9"
];

// Light tints, as from a highlighter
const HIGHLIGHT_COLORS = [
  "#FEF08A",
  "#FED7AA",
  "#FECACA",
  "#FBCFE8",
  "#E9D5FF",
  "#BFDBFE",
  "#BBF7D0"
];

// Matches no swatch, as the picker would otherwise pick its first
const NO_COLOR = "#00000000";

type ColorPopoverProps = {
  name: string;
  tooltip: ReactNode;
  icon: ReactNode;
  colors: readonly string[];
  /** The selection's colour; none while it has its default */
  color: string | undefined;
  /** What its default is: the theme's text colour, or no colour at all */
  defaultKind: "text" | "none";
  defaultLabel: string;
  onPick: (chain: ChainedCommands, color: string) => ChainedCommands;
  onDefault: (chain: ChainedCommands) => ChainedCommands;
};

// A toolbar button that opens swatches, and after them, set apart, the
// default; picking either closes it
const ColorPopover = ({
  name,
  tooltip,
  icon,
  colors,
  color,
  defaultKind,
  defaultLabel,
  onPick,
  onDefault
}: ColorPopoverProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const canColor = useRichTextEditorState(canFormatText);
  const [isOpen, setIsOpen] = useState(false);
  const pick = (run: (chain: ChainedCommands) => ChainedCommands): void => {
    run(editor.chain().focus()).run();
    setIsOpen(false);
  };

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Tip label={tooltip ?? name}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isDisabled={isDisabled || isReadOnly || !canColor}
        >
          {icon}
        </Button>
      </Tip>
      <Popover.Content placement="bottom">
        <Popover.Dialog
          aria-label={name}
          className="tds-row tds-items-center tds-flex-gap-sm"
        >
          <ColorSwatchPicker
            aria-label={name}
            size="sm"
            // Without a colour, none of the swatches is picked
            defaultValue={color ?? NO_COLOR}
            onChange={(picked) => {
              pick((chain) => onPick(chain, picked.toString("hex")));
            }}
          >
            {colors.map((swatch) => (
              <ColorSwatchPicker.Item key={swatch} color={swatch} />
            ))}
          </ColorSwatchPicker>
          <Separator orientation="vertical" />
          <Tip label={defaultLabel}>
            <AriaToggleButton
              aria-label={defaultLabel}
              data-tds="rich-text-editor-default-color"
              data-tds-default={defaultKind}
              isSelected={color === undefined}
              onChange={() => {
                pick(onDefault);
              }}
            />
          </Tip>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

type RichTextEditorTextColorProps = Omit<ToolbarButtonProps, "children"> & {
  /** The swatches to pick from, as CSS colours */
  colors?: readonly string[];
};

// Colours the selected text from swatches, or gives it back the theme's
// colour. Its icon takes the colour the selection has
const RichTextEditorTextColor = ({
  colors = TEXT_COLORS,
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorTextColorProps): ReactElement => {
  const strings = useLocalizedStrings();
  const color = useRichTextEditorState(
    (current) =>
      current.getAttributes("textStyle")["color"] as string | undefined
  );
  const name = ariaLabel ?? strings.format("richTextEditor.textColor");

  return (
    <ColorPopover
      name={name}
      tooltip={tooltip ?? name}
      icon={
        <TextColorIcon size="sm" {...(color ? { style: { color } } : {})} />
      }
      colors={colors}
      color={color}
      defaultKind="text"
      defaultLabel={strings.format("richTextEditor.defaultColor")}
      onPick={(chain, picked) => chain.setColor(picked)}
      onDefault={(chain) => chain.unsetColor()}
    />
  );
};

RichTextEditorTextColor.displayName = "RichTextEditor.TextColor";

type RichTextEditorHighlightColorProps = Omit<
  ToolbarButtonProps,
  "children"
> & {
  /** The swatches to pick from, as CSS colours */
  colors?: readonly string[];
};

// Highlights the selected text from swatches, or takes its highlight off
const RichTextEditorHighlightColor = ({
  colors = HIGHLIGHT_COLORS,
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorHighlightColorProps): ReactElement => {
  const strings = useLocalizedStrings();
  const color = useRichTextEditorState(
    (current) =>
      current.getAttributes("highlight")["color"] as string | undefined
  );
  const name = ariaLabel ?? strings.format("richTextEditor.highlightColor");

  return (
    <ColorPopover
      name={name}
      tooltip={tooltip ?? name}
      icon={<HighlightIcon size="sm" />}
      colors={colors}
      color={color}
      defaultKind="none"
      defaultLabel={strings.format("richTextEditor.noHighlight")}
      onPick={(chain, picked) => chain.setHighlight({ color: picked })}
      onDefault={(chain) => chain.unsetHighlight()}
    />
  );
};

RichTextEditorHighlightColor.displayName = "RichTextEditor.HighlightColor";

type RichTextEditorAlignmentProps = Omit<ToolbarButtonProps, "children">;

// The paragraph's alignment from a menu, its button showing the alignment
// the selection has
const RichTextEditorAlignment = ({
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorAlignmentProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const aligns = useRichTextEditorState(canAlign);
  const alignment = useRichTextEditorState(alignmentOf);
  const name = ariaLabel ?? strings.format("richTextEditor.alignment");

  return (
    <Dropdown>
      <Tip label={tooltip ?? name}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isDisabled={isDisabled || isReadOnly || !aligns}
        >
          {ALIGNMENTS[alignment].icon}
        </Button>
      </Tip>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={name}
          selectionMode="single"
          selectedKeys={[alignment]}
          onAction={(key) => {
            const alignment = ALIGNMENT_ORDER.find((each) => each === key);
            if (alignment)
              setAlignment(editor.chain().focus(), alignment).run();
          }}
        >
          {ALIGNMENT_ORDER.map((each) => (
            <Dropdown.Item
              key={each}
              id={each}
              textValue={strings.format(ALIGNMENTS[each].key)}
            >
              {ALIGNMENTS[each].icon}
              {strings.format(ALIGNMENTS[each].key)}
              <Dropdown.ItemIndicator placement="end" />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
};

RichTextEditorAlignment.displayName = "RichTextEditor.Alignment";

export {
  Tip,
  RichTextEditorActionButton,
  RichTextEditorAlignment,
  RichTextEditorCommandButton,
  RichTextEditorHighlightColor,
  RichTextEditorTextColor,
  RichTextEditorToggleButton,
  RichTextEditorToolbar,
  RichTextEditorToolbarGroup
};
export type {
  RichTextEditorAction,
  RichTextEditorActionButtonProps,
  RichTextEditorAlignmentProps,
  RichTextEditorCommand,
  RichTextEditorCommandButtonProps,
  RichTextEditorHighlightColorProps,
  RichTextEditorTextColorProps,
  RichTextEditorToggleButtonProps,
  RichTextEditorToolbarGroupProps,
  RichTextEditorToolbarProps,
  ToolbarButtonProps
};
