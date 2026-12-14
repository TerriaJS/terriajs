import {
  RichTextEditorCharacterCount,
  RichTextEditorContent,
  RichTextEditorFooter,
  RichTextEditorLabel,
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
  RichTextEditorCommandMenu,
  RichTextEditorTextStyle
} from "./RichTextEditorMenus";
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
import {
  RichTextEditorVideo,
  RichTextEditorVideoMenu
} from "./RichTextEditorVideo";

// Compound component. Imported from its own path, not the package's root, so
// apps without Tiptap don't need it
export const RichTextEditor = Object.assign(RichTextEditorRoot, {
  Root: RichTextEditorRoot,
  Label: RichTextEditorLabel,
  Shell: RichTextEditorShell,
  Toolbar: RichTextEditorToolbar,
  ToolbarGroup: RichTextEditorToolbarGroup,
  ToggleButton: RichTextEditorToggleButton,
  ActionButton: RichTextEditorActionButton,
  CommandButton: RichTextEditorCommandButton,
  CommandMenu: RichTextEditorCommandMenu,
  TextStyle: RichTextEditorTextStyle,
  TextColor: RichTextEditorTextColor,
  HighlightColor: RichTextEditorHighlightColor,
  Link: RichTextEditorLink,
  LinkMenu: RichTextEditorLinkMenu,
  Table: RichTextEditorTable,
  TableMenu: RichTextEditorTableMenu,
  Image: RichTextEditorImage,
  ImageMenu: RichTextEditorImageMenu,
  Video: RichTextEditorVideo,
  VideoMenu: RichTextEditorVideoMenu,
  Alignment: RichTextEditorAlignment,
  Content: RichTextEditorContent,
  Footer: RichTextEditorFooter,
  CharacterCount: RichTextEditorCharacterCount
});

export {
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
export {
  canAlign,
  canFormatText,
  canStyleBlocks,
  selectedNodeName
} from "./selectionState";
export { RichTextContent } from "./RichTextContent";
export type { RichTextContentProps } from "./RichTextContent";
export { isEmbeddable, VIDEO_PROVIDERS, vimeo, youTube } from "./videoEmbed";
export type { VideoProvider } from "./videoEmbed";
export type { RichTextEditorContextValue } from "./RichTextEditorContext";
export type {
  RichTextEditorCharacterCountProps,
  RichTextEditorContentProps,
  RichTextEditorCounts,
  RichTextEditorDetails,
  RichTextEditorFooterProps,
  RichTextEditorLabelProps,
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
export type {
  HeadingLevel,
  RichTextEditorCommandMenuProps,
  RichTextEditorTextStyleProps
} from "./RichTextEditorMenus";
export type { RichTextEditorLinkProps } from "./RichTextEditorLink";
export type { RichTextEditorTableProps } from "./RichTextEditorTable";
export type { RichTextEditorImageProps } from "./RichTextEditorImage";
export type { RichTextEditorVideoProps } from "./RichTextEditorVideo";
