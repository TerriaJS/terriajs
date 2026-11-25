import {
  RichTextEditorCharacterCount,
  RichTextEditorContent,
  RichTextEditorFooter,
  RichTextEditorRoot,
  RichTextEditorShell
} from "./RichTextEditor";
import {
  RichTextEditorActionButton,
  RichTextEditorAlignment,
  RichTextEditorCommandButton,
  RichTextEditorHighlightColor,
  RichTextEditorTextColor,
  RichTextEditorToggleButton,
  RichTextEditorToolbar,
  RichTextEditorToolbarGroup
} from "./RichTextEditorToolbar";
import {
  RichTextEditorLink,
  RichTextEditorLinkMenu
} from "./RichTextEditorLink";
import {
  RichTextEditorTable,
  RichTextEditorTableMenu
} from "./RichTextEditorTable";
import {
  RichTextEditorImage,
  RichTextEditorImageMenu
} from "./RichTextEditorImage";

// Compound component. Imported from its own path, not the package's root, so
// apps without Tiptap don't need it
export const RichTextEditor = Object.assign(RichTextEditorRoot, {
  Root: RichTextEditorRoot,
  Shell: RichTextEditorShell,
  Toolbar: RichTextEditorToolbar,
  ToolbarGroup: RichTextEditorToolbarGroup,
  ToggleButton: RichTextEditorToggleButton,
  ActionButton: RichTextEditorActionButton,
  CommandButton: RichTextEditorCommandButton,
  TextColor: RichTextEditorTextColor,
  HighlightColor: RichTextEditorHighlightColor,
  Link: RichTextEditorLink,
  LinkMenu: RichTextEditorLinkMenu,
  Table: RichTextEditorTable,
  TableMenu: RichTextEditorTableMenu,
  Image: RichTextEditorImage,
  ImageMenu: RichTextEditorImageMenu,
  Alignment: RichTextEditorAlignment,
  Content: RichTextEditorContent,
  Footer: RichTextEditorFooter,
  CharacterCount: RichTextEditorCharacterCount
});

export {
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
export type { RichTextEditorContextValue } from "./RichTextEditorContext";
export type {
  RichTextEditorCharacterCountProps,
  RichTextEditorContentProps,
  RichTextEditorCounts,
  RichTextEditorDetails,
  RichTextEditorFooterProps,
  RichTextEditorProps,
  RichTextEditorShellProps,
  RichTextEditorValue
} from "./RichTextEditor";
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
  RichTextEditorToolbarProps
} from "./RichTextEditorToolbar";
export type { RichTextEditorLinkProps } from "./RichTextEditorLink";
export type { RichTextEditorTableProps } from "./RichTextEditorTable";
export type { RichTextEditorImageProps } from "./RichTextEditorImage";
