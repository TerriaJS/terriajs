import {
  CheckIcon,
  CopyIcon,
  EditIcon,
  LinkIcon,
  UnlinkIcon
} from "@terria/design-system-icons";
import { getMarkRange } from "@tiptap/core";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { Button } from "../Button";
import { FieldError, Label, TextField } from "../Field";
import { Input } from "../Input";
import { Link } from "../Link";
import { Popover } from "../Popover";
import { Separator } from "../Separator";
import { ToggleButton } from "../ToggleButton";
import { Toolbar } from "../Toolbar";
import {
  useEditingPopover,
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import { useMenuOptions } from "./menuOptions";
import { Tip, type ToolbarButtonProps } from "./RichTextEditorToolbar";
import { isLinkable } from "./linkAddress";
import { linkFollowsTextKey } from "./linkFollowsText";
import { canFormatText } from "./selectionState";

type LinkTarget = { href: string; text: string };

// What a link would cover: the link the selection is in, or the selection
const linkRangeOf = (editor: Editor): { from: number; to: number } => {
  const { selection, schema } = editor.state;
  const link = schema.marks["link"];
  return (
    (link && getMarkRange(selection.$from, link)) ?? {
      from: selection.from,
      to: selection.to
    }
  );
};

const linkTargetOf = (editor: Editor): LinkTarget => {
  const { from, to } = linkRangeOf(editor);
  return {
    href: (editor.getAttributes("link")["href"] as string | undefined) ?? "",
    text: editor.state.doc.textBetween(from, to)
  };
};

// Links what the selection covers. Its text stays unless it's given other
// text; without text, the address is the link's text
const applyLink = (editor: Editor, { href, text }: LinkTarget): void => {
  // Without the spaces around the selection, which a double-click can take
  // with a word
  const selected = linkRangeOf(editor);
  const selectedText = editor.state.doc.textBetween(selected.from, selected.to);
  const current = selectedText.trim();
  const range = current
    ? {
        from:
          selected.from + selectedText.length - selectedText.trimStart().length,
        to: selected.to - (selectedText.length - selectedText.trimEnd().length)
      }
    : selected;
  const label = text.trim() || href;
  const chain = editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setMeta(linkFollowsTextKey, true);
      return true;
    });
  if (label === current && range.from !== range.to) {
    chain.setTextSelection(range).setLink({ href }).run();
    return;
  }
  chain
    .insertContentAt(range, {
      type: "text",
      text: label,
      marks: [{ type: "link", attrs: { href } }]
    })
    .run();
};

type LinkFormProps = {
  initial: LinkTarget;
  onApply: (target: LinkTarget) => void;
  onCancel?: () => void;
};

// A link's address and its text, applied on Enter or Apply
const LinkForm = ({
  initial,
  onApply,
  onCancel
}: LinkFormProps): ReactElement => {
  const strings = useLocalizedStrings();
  const [href, setHref] = useState(initial.href);
  const [text, setText] = useState(initial.text);
  const address = href.trim();
  const isValid = address !== "" && isLinkable(address);
  // Escape stops editing, where the form can be cancelled
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && onCancel) {
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <form
      data-tds="rich-text-editor-link-form"
      className="tds-stack tds-flex-gap-sm"
      // isLinkable decides, not the browser's url check, which refuses a
      // path on the page's own site
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // A link that was its own address, its text left as it was, has no
        // name: it takes its new address as its text
        const isUnnamed =
          initial.text === initial.href && text.trim() === initial.text;
        if (isValid) {
          onApply({ href: address, text: isUnnamed ? "" : text });
        }
      }}
    >
      <TextField
        value={href}
        onChange={setHref}
        isInvalid={address !== "" && !isValid}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Only once the user has opened the form, to type the address they opened it for
        autoFocus
      >
        <Label>{strings.format("richTextEditor.linkAddress")}</Label>
        <Input type="url" onKeyDown={onKeyDown} />
        <FieldError>
          {strings.format("richTextEditor.linkAddressError")}
        </FieldError>
      </TextField>
      <TextField value={text} onChange={setText}>
        <Label>{strings.format("richTextEditor.linkText")}</Label>
        <Input onKeyDown={onKeyDown} />
      </TextField>
      <div className="tds-row tds-justify-end tds-flex-gap-sm">
        {onCancel && (
          <Button size="sm" variant="tertiary" onPress={onCancel}>
            {strings.format("richTextEditor.cancel")}
          </Button>
        )}
        <Button size="sm" type="submit" isDisabled={!isValid}>
          {strings.format("richTextEditor.apply")}
        </Button>
      </div>
    </form>
  );
};

type RichTextEditorLinkProps = Omit<ToolbarButtonProps, "children">;

// Links the selected text, or writes a link: its address, and its text,
// which is the selection's to start with. Pressed while the selection is in
// a link
const RichTextEditorLink = ({
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorLinkProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isOpen, setIsOpen] = useEditingPopover();
  const canLink = useRichTextEditorState(canFormatText);
  const isLink = useRichTextEditorState((current) => current.isActive("link"));
  const name = ariaLabel ?? strings.format("richTextEditor.link");

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Tip label={tooltip ?? name}>
        <ToggleButton
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isSelected={isLink}
          isDisabled={isDisabled || isReadOnly || !canLink}
        >
          <LinkIcon size="sm" />
        </ToggleButton>
      </Tip>
      <Popover.Content placement="bottom">
        <Popover.Dialog aria-label={name}>
          <LinkForm
            initial={linkTargetOf(editor)}
            onApply={(target) => {
              applyLink(editor, target);
              setIsOpen(false);
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

RichTextEditorLink.displayName = "RichTextEditor.Link";

// What can be done with the link the caret is in: open it, at its address,
// edit it, copy its address or take it off. Editing shows its form instead
const LinkMenuContent = ({ href }: { href: string }): ReactElement => {
  const { editor } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isEditing, setIsEditing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const copyLabel = strings.format(
    isCopied ? "richTextEditor.linkCopied" : "richTextEditor.copyLink"
  );

  if (isEditing) {
    return (
      <LinkForm
        initial={linkTargetOf(editor)}
        onApply={(target) => {
          applyLink(editor, target);
          setIsEditing(false);
        }}
        onCancel={() => {
          setIsEditing(false);
          editor.commands.focus();
        }}
      />
    );
  }

  return (
    <Toolbar
      aria-label={strings.format("richTextEditor.linkOptions")}
      data-tds-rich-text-editor-toolbar
    >
      {/* An address it doesn't link to, given as content, is shown, not
          linked */}
      {isLinkable(href) ? (
        <Link href={href} target="_blank" rel="noopener noreferrer">
          {href}
        </Link>
      ) : (
        <span>{href}</span>
      )}
      <Separator />
      <Tip label={strings.format("richTextEditor.editLink")}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={strings.format("richTextEditor.editLink")}
          onPress={() => {
            setIsEditing(true);
          }}
        >
          <EditIcon size="sm" />
        </Button>
      </Tip>
      <Tip label={copyLabel}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={copyLabel}
          onPress={() => {
            navigator.clipboard.writeText(href).then(
              () => {
                setIsCopied(true);
              },
              () => undefined
            );
          }}
        >
          {isCopied ? <CheckIcon size="sm" /> : <CopyIcon size="sm" />}
        </Button>
      </Tip>
      <Tip label={strings.format("richTextEditor.unlink")}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={strings.format("richTextEditor.unlink")}
          onPress={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
          }}
        >
          <UnlinkIcon size="sm" />
        </Button>
      </Tip>
    </Toolbar>
  );
};

// Floats by a link while the caret is in it, as long as the text can be
// edited; clicking a link puts the caret there rather than opening it
const RichTextEditorLinkMenu = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const menuOptions = useMenuOptions();
  const href = useRichTextEditorState((current) =>
    current.isActive("link")
      ? (current.getAttributes("link")["href"] as string | undefined)
      : undefined
  );

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="richTextEditorLinkMenu"
      shouldShow={({ editor: current, element }) =>
        !current.isDestroyed &&
        current.isEditable &&
        current.isActive("link") &&
        (current.view.hasFocus() || element.contains(document.activeElement))
      }
      options={menuOptions}
      data-tds="rich-text-editor-link-menu"
    >
      {/* Keyed by the link, so another link starts out of editing */}
      {href !== undefined && <LinkMenuContent key={href} href={href} />}
    </BubbleMenu>
  );
};

RichTextEditorLinkMenu.displayName = "RichTextEditor.LinkMenu";

export { RichTextEditorLink, RichTextEditorLinkMenu };
export type { RichTextEditorLinkProps };
