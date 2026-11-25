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
  H5Icon,
  H6Icon,
  ItalicIcon,
  ListIcon,
  ListNumbersIcon,
  StrikethroughIcon,
  SubscriptIcon,
  SuperscriptIcon,
  TrashIcon,
  UnderlineIcon
} from "@terria/design-system-icons";
import type { ChainedCommands, Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import type { LocalizedStringKey } from "../../i18n/strings";
import type { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { isEmpty } from "./isEmpty";
import { canAlign, canFormatText, canStyleBlocks } from "./selectionState";

// The toolbar's formats, blocks and actions: what each is called, its icon,
// and what it does, shared by its buttons and menus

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
  4: <H4Icon size="sm" />,
  5: <H5Icon size="sm" />,
  6: <H6Icon size="sm" />
};

const heading = (level: 1 | 2 | 3 | 4 | 5 | 6): Command => ({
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
  "heading-5": heading(5),
  "heading-6": heading(6),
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

export {
  ACTIONS,
  ALIGNMENT_ORDER,
  ALIGNMENTS,
  alignmentOf,
  COMMANDS,
  setAlignment
};
export type { Alignment, RichTextEditorAction, RichTextEditorCommand };
