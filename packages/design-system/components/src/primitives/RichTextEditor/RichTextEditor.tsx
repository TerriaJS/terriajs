import type {
  Content,
  EditorOptions,
  Extensions,
  JSONContent
} from "@tiptap/core";
import { Highlight } from "@tiptap/extension-highlight";
import { Subscript } from "@tiptap/extension-subscript";
import { TableKit } from "@tiptap/extension-table";
import { Superscript } from "@tiptap/extension-superscript";
import { TextAlign } from "@tiptap/extension-text-align";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode
} from "react";
import {
  Group as AriaGroup,
  type GroupProps as AriaGroupProps
} from "react-aria-components/Group";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { CaptionedImage } from "./captionedImage";
import { EditsWhenEditable, FROM_VALUE } from "./editsWhenEditable";
import { isEmpty } from "./isEmpty";
import { isLinkable } from "./linkAddress";
import { LinkFollowsText } from "./linkFollowsText";
import { LinkOpensOnModifierClick } from "./linkOpensOnModifierClick";
import { TableShortcuts } from "./tableShortcuts";
import { VIDEO_PROVIDERS, VideoEmbed, type VideoProvider } from "./videoEmbed";
import { dataAttr } from "../../utils/dataAttr";
import type { InputVariant } from "../Input/Input";
import {
  RichTextEditorContext,
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import { Label, type LabelProps } from "../Field";
import "../Input/Input.css";
import "./RichTextEditor.css";

type RichTextEditorValue = JSONContent;

type RichTextEditorDetails = {
  /** Its HTML, empty when there's nothing in it */
  html: string;
  text: string;
  isEmpty: boolean;
  characters: number;
  words: number;
};

type RichTextEditorProps = {
  /** Its content, while it's controlled */
  value?: RichTextEditorValue;
  /** Its content to start with: JSON, or HTML */
  defaultValue?: Content;
  /** Given its content as it's edited, with its HTML, text and counts */
  onValueChange?: (
    value: RichTextEditorValue,
    details: RichTextEditorDetails
  ) => void;
  /** Shown while it's empty */
  placeholder?: string;
  /** The most characters it takes. Read once, as it's made: to change
   * it, remake the editor, as with a new key */
  maxLength?: number;
  isDisabled?: boolean;
  /** Focusable and readable, but not editable */
  isReadOnly?: boolean;
  /** The sites it embeds videos from, YouTube and Vimeo unless it's given
   * others. Read once, as it's made */
  videoProviders?: readonly VideoProvider[];
  /** Tiptap extensions, after its own: StarterKit, Subscript, Superscript,
   * TextStyle, Color, Highlight, TableKit, an image with a caption, a
   * video, TextAlign, Placeholder and CharacterCount */
  extensions?: Extensions;
  /** Tiptap's own options, for what the props don't cover: those they do
   * aren't taken, as they'd replace them */
  editorOptions?: Partial<
    Omit<
      EditorOptions,
      "extensions" | "content" | "editable" | "editorProps" | "onUpdate"
    >
  >;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  children: ReactNode;
};

// The empty paragraphs the editor keeps at its end, to leave a heading, quote
// or list by, aren't content
const TRAILING_EMPTY_PARAGRAPHS = /(<p><\/p>)+$/;

const detailsOf = (editor: Editor): RichTextEditorDetails => {
  const counts = editor.storage.characterCount;
  return {
    html: isEmpty(editor)
      ? ""
      : editor.getHTML().replace(TRAILING_EMPTY_PARAGRAPHS, ""),
    text: editor.getText(),
    isEmpty: isEmpty(editor),
    characters: counts.characters(),
    words: counts.words()
  };
};

const sameContent = (a: JSONContent, b: JSONContent): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

// The editor's attributes on its multiline textbox, as they are now
const textboxAttributes = ({
  label,
  labelledBy,
  describedBy,
  placeholder,
  isDisabled,
  isReadOnly
}: {
  label: string | undefined;
  labelledBy: string | undefined;
  describedBy: string | undefined;
  placeholder: string | undefined;
  isDisabled: boolean;
  isReadOnly: boolean;
}): Record<string, string> => ({
  role: "textbox",
  "aria-multiline": "true",
  "data-tds": "rich-text-editor-text",
  class: "tds-flow tds-rich-text",
  ...(label ? { "aria-label": label } : {}),
  ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
  ...(describedBy ? { "aria-describedby": describedBy } : {}),
  ...(placeholder ? { "aria-placeholder": placeholder } : {}),
  ...(isDisabled ? { "aria-disabled": "true" } : {}),
  // Read only, it can't be edited but can still be reached to read
  ...(isReadOnly && !isDisabled
    ? { "aria-readonly": "true", tabindex: "0" }
    : {})
});

/**
 * Rich text, edited as it reads, on Tiptap: the parts inside it, its shell,
 * toolbar, content and footer, share its editor. Its content is Tiptap JSON,
 * given back with its HTML and text as it's edited
 */
const RichTextEditorRoot = ({
  value,
  defaultValue,
  onValueChange,
  placeholder,
  maxLength: givenMaxLength,
  isDisabled = false,
  isReadOnly = false,
  videoProviders: givenVideoProviders = VIDEO_PROVIDERS,
  extensions = [],
  editorOptions,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  children
}: RichTextEditorProps): ReactElement | null => {
  const strings = useLocalizedStrings();
  const label =
    ariaLabel ??
    (labelledBy ? undefined : strings.format("richTextEditor.label"));
  const attributes = useMemo(
    () =>
      textboxAttributes({
        label,
        labelledBy,
        describedBy,
        placeholder,
        isDisabled,
        isReadOnly
      }),
    [label, labelledBy, describedBy, placeholder, isDisabled, isReadOnly]
  );
  // As the editor was made with them, for its video form and count too
  const [videoProviders] = useState(givenVideoProviders);
  const [maxLength] = useState(givenMaxLength);
  // The latest handler, as the editor keeps the one it was made with
  const onValueChangeRef = useRef(onValueChange);
  // Its placeholder, as the editor draws it
  const placeholderRef = useRef(placeholder);
  useEffect(() => {
    onValueChangeRef.current = onValueChange;
  }, [onValueChange]);

  // Not made yet in Next.js's first render, nor ever on a server, whatever
  // Tiptap's types say
  const editor = useEditor({
    ...editorOptions,
    extensions: [
      // Clicking a link puts the caret in it, for its menu, and Cmd- or
      // Ctrl-click opens it; where the text can't be edited, the browser
      // opens it. It links only to web, email and phone addresses
      StarterKit.configure({
        link: { openOnClick: false, isAllowedUri: (url) => isLinkable(url) }
      }),
      EditsWhenEditable,
      LinkFollowsText,
      LinkOpensOnModifierClick,
      // Text is one or the other: either turns the other off
      Subscript.extend({ excludes: "superscript" }),
      Superscript.extend({ excludes: "subscript" }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      // Columns resize by dragging their edges
      TableKit.configure({ table: { resizable: true } }),
      TableShortcuts,
      CaptionedImage.configure({
        captionPlaceholder: strings.format("richTextEditor.captionPlaceholder")
      }),
      VideoEmbed.configure({ providers: videoProviders }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      // eslint-disable-next-line react-hooks/refs -- Tiptap calls it as it draws the placeholder, for the one it has now
      Placeholder.configure({
        placeholder: () => placeholderRef.current ?? ""
      }),
      CharacterCount.configure({ limit: maxLength ?? null }),
      ...extensions
    ],
    content: value ?? defaultValue ?? "",
    editable: !isDisabled && !isReadOnly,
    editorProps: { attributes },
    onUpdate: ({ editor: updated }) => {
      onValueChangeRef.current?.(updated.getJSON(), detailsOf(updated));
    }
  }) as Editor | null;

  useEffect(() => {
    if (!editor) return;

    editor.setOptions({ editorProps: { attributes } });
    editor.setEditable(!isDisabled && !isReadOnly, false);
  }, [editor, attributes, isDisabled, isReadOnly]);

  // The placeholder is redrawn as it changes
  useEffect(() => {
    if (!editor || placeholderRef.current === placeholder) return;

    placeholderRef.current = placeholder;
    editor.view.dispatch(editor.state.tr);
  }, [editor, placeholder]);

  // A controlled value replaces what's there, unless it's what's there
  useEffect(() => {
    if (editor && value && !sameContent(value, editor.getJSON())) {
      editor
        .chain()
        .setMeta(FROM_VALUE, true)
        .setContent(value, { emitUpdate: false })
        .run();
    }
  }, [editor, value]);

  const context = useMemo(
    () =>
      editor && { editor, isDisabled, isReadOnly, maxLength, videoProviders },
    [editor, isDisabled, isReadOnly, maxLength, videoProviders]
  );

  // Its parts need the editor, so it shows once it's made
  if (!context) return null;

  return (
    <RichTextEditorContext.Provider value={context}>
      {children}
    </RichTextEditorContext.Provider>
  );
};

RichTextEditorRoot.displayName = "RichTextEditor";

type RichTextEditorLabelProps = LabelProps;

// Names the editor, given its id as the editor's aria-labelledby, and puts
// the caret in it when it's clicked, as a field's label focuses its field:
// a label focuses only form controls, which the editor isn't
const RichTextEditorLabel = ({
  onClick,
  ...props
}: RichTextEditorLabelProps): ReactElement => {
  const { editor, isDisabled } = useRichTextEditor();
  return (
    <Label
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!isDisabled) editor.commands.focus();
      }}
    />
  );
};

RichTextEditorLabel.displayName = "RichTextEditor.Label";

type RichTextEditorShellProps = Omit<AriaGroupProps, "isDisabled"> & {
  /** Secondary sits on a surface, a modal or a drawer */
  variant?: InputVariant;
};

// The editor's field: its toolbar, content and footer, ringed while
// anything in it has focus
const RichTextEditorShell = ({
  variant = "primary",
  ...props
}: RichTextEditorShellProps): ReactElement => {
  const { isDisabled, isReadOnly } = useRichTextEditor();
  return (
    <AriaGroup
      role="presentation"
      {...props}
      isDisabled={isDisabled}
      data-tds="rich-text-editor-shell"
      data-tds-variant={variant}
      data-tds-readonly={dataAttr(isReadOnly)}
    />
  );
};

RichTextEditorShell.displayName = "RichTextEditor.Shell";

type RichTextEditorContentProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
>;

// The text, scrolling under the toolbar once it's taller than its maximum
const RichTextEditorContent = (
  props: RichTextEditorContentProps
): ReactElement => {
  const { editor } = useRichTextEditor();
  return (
    <EditorContent
      {...props}
      editor={editor}
      data-tds="rich-text-editor-content"
    />
  );
};

RichTextEditorContent.displayName = "RichTextEditor.Content";

type RichTextEditorFooterProps = HTMLAttributes<HTMLDivElement>;

// Under the text: a hint, a count
const RichTextEditorFooter = (
  props: RichTextEditorFooterProps
): ReactElement => <div {...props} data-tds="rich-text-editor-footer" />;

RichTextEditorFooter.displayName = "RichTextEditor.Footer";

type RichTextEditorCounts = {
  characters: number;
  words: number;
  limit: number | undefined;
};

type RichTextEditorCharacterCountProps = Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children"
> & {
  /** Counts its words too */
  showWords?: boolean;
  /** Writes the count its own way */
  children?: (counts: RichTextEditorCounts) => ReactNode;
};

// How much is written: characters, or characters out of its maximum
const RichTextEditorCharacterCount = ({
  showWords,
  children,
  ...props
}: RichTextEditorCharacterCountProps): ReactElement => {
  const { maxLength } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const { characters, words } = useRichTextEditorState(
    (editor) => ({
      characters: editor.storage.characterCount.characters(),
      words: editor.storage.characterCount.words()
    }),
    (a, b) => a.characters === b?.characters && a.words === b.words
  );
  const counts = { characters, words, limit: maxLength };

  const text = (): ReactNode => {
    if (children) return children(counts);
    if (maxLength !== undefined) {
      return strings.format("richTextEditor.characterLimit", {
        characters,
        limit: maxLength
      });
    }
    return strings.format("richTextEditor.characters", {
      characters,
      ...(showWords ? { words } : {})
    });
  };

  return (
    <span
      {...props}
      data-tds="rich-text-editor-character-count"
      data-tds-over-limit={dataAttr(
        maxLength !== undefined && characters > maxLength
      )}
    >
      {text()}
    </span>
  );
};

RichTextEditorCharacterCount.displayName = "RichTextEditor.CharacterCount";

export {
  RichTextEditorCharacterCount,
  RichTextEditorContent,
  RichTextEditorLabel,
  RichTextEditorFooter,
  RichTextEditorRoot,
  RichTextEditorShell
};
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
};
