import {
  EditIcon,
  PhotoPlusIcon,
  TrashIcon
} from "@terria/design-system-icons";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { Button } from "../Button";
import { Description, Label, TextField } from "../Field";
import { Input } from "../Input";
import { Popover } from "../Popover";
import { ToggleButton } from "../ToggleButton";
import { Toolbar } from "../Toolbar";
import {
  useEditingPopover,
  useRichTextEditor,
  useRichTextEditorState
} from "./RichTextEditorContext";
import { useMenuOptions } from "./menuOptions";
import { selectedNodeName } from "./selectionState";
import { Tip, type ToolbarButtonProps } from "./RichTextEditorToolbar";

type ImageTarget = { src: string; alt: string };

const textAttribute = (editor: Editor, name: string): string => {
  const value: unknown = editor.getAttributes("image")[name];
  return typeof value === "string" ? value : "";
};

// The selected image's address and alt text, or none for a new one
const imageTargetOf = (editor: Editor): ImageTarget =>
  editor.isActive("image")
    ? {
        src: textAttribute(editor, "src"),
        alt: textAttribute(editor, "alt")
      }
    : { src: "", alt: "" };

// Changes the selected image, or inserts one where the selection is. Its
// caption is written under it, where it is
const applyImage = (editor: Editor, { src, alt }: ImageTarget): void => {
  // Without alt text, it's decorative: an empty alt, which assistive
  // technology skips, rather than none, where it reads out the address
  const attrs = { src, alt: alt.trim() };
  const chain = editor.chain().focus();
  if (editor.isActive("image")) {
    chain.updateAttributes("image", attrs).run();
    return;
  }
  chain.insertContent({ type: "image", attrs }).run();
};

type ImageFormProps = {
  initial: ImageTarget;
  onApply: (target: ImageTarget) => void;
  onCancel?: () => void;
};

// An image's address and its alt text, applied on Enter or Apply; Escape
// cancels it, where it can be
const ImageForm = ({
  initial,
  onApply,
  onCancel
}: ImageFormProps): ReactElement => {
  const strings = useLocalizedStrings();
  const [src, setSrc] = useState(initial.src);
  const [alt, setAlt] = useState(initial.alt);
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && onCancel) {
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <form
      data-tds="rich-text-editor-image-form"
      className="tds-stack tds-flex-gap-sm"
      // The browser's url check refuses a path on the page's own site
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (src.trim()) onApply({ src: src.trim(), alt });
      }}
    >
      <TextField
        value={src}
        onChange={setSrc}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Only once the user has opened the form, to type the address they opened it for
        autoFocus
      >
        <Label>{strings.format("richTextEditor.imageAddress")}</Label>
        <Input type="url" onKeyDown={onKeyDown} />
      </TextField>
      <TextField value={alt} onChange={setAlt}>
        <Label>{strings.format("richTextEditor.imageAlt")}</Label>
        <Input onKeyDown={onKeyDown} />
        <Description>
          {strings.format("richTextEditor.imageAltHint")}
        </Description>
      </TextField>
      <div className="tds-row tds-justify-end tds-flex-gap-sm">
        {onCancel && (
          <Button size="sm" variant="tertiary" onPress={onCancel}>
            {strings.format("richTextEditor.cancel")}
          </Button>
        )}
        <Button size="sm" type="submit" isDisabled={!src.trim()}>
          {strings.format("richTextEditor.apply")}
        </Button>
      </div>
    </form>
  );
};

type RichTextEditorImageProps = Omit<ToolbarButtonProps, "children">;

// Inserts an image from its address, or edits the selected one: pressed
// while an image is selected. Its caption is written under it
const RichTextEditorImage = ({
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorImageProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isOpen, setIsOpen] = useEditingPopover();
  const isImage = useRichTextEditorState((current) =>
    current.isActive("image")
  );
  // Its own kind edited, or inserted where text is
  const canInsert = useRichTextEditorState((current) => {
    const selected = selectedNodeName(current);
    return selected === undefined || selected === "image";
  });
  const name = ariaLabel ?? strings.format("richTextEditor.image");

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Tip label={tooltip ?? name}>
        <ToggleButton
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isSelected={isImage}
          isDisabled={isDisabled || isReadOnly || !canInsert}
        >
          <PhotoPlusIcon size="sm" />
        </ToggleButton>
      </Tip>
      <Popover.Content placement="bottom">
        <Popover.Dialog aria-label={name}>
          <ImageForm
            initial={imageTargetOf(editor)}
            onApply={(target) => {
              applyImage(editor, target);
              setIsOpen(false);
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

RichTextEditorImage.displayName = "RichTextEditor.Image";

// What can be done with the selected image: edit its address and alt text,
// or remove it. Editing shows its form instead
const ImageMenuContent = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isEditing, setIsEditing] = useState(false);
  const editLabel = strings.format("richTextEditor.editImage");
  const removeLabel = strings.format("richTextEditor.removeImage");

  if (isEditing) {
    return (
      <ImageForm
        initial={imageTargetOf(editor)}
        onApply={(target) => {
          applyImage(editor, target);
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
      aria-label={strings.format("richTextEditor.imageOptions")}
      data-tds-rich-text-editor-toolbar
    >
      <Tip label={editLabel}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={editLabel}
          onPress={() => {
            setIsEditing(true);
          }}
        >
          <EditIcon size="sm" />
        </Button>
      </Tip>
      <Tip label={removeLabel}>
        <Button
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={removeLabel}
          onPress={() => {
            editor.chain().focus().deleteSelection().run();
          }}
        >
          <TrashIcon size="sm" />
        </Button>
      </Tip>
    </Toolbar>
  );
};

// Floats by the selected image, as long as the text can be edited
const RichTextEditorImageMenu = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const menuOptions = useMenuOptions();
  const src = useRichTextEditorState((current) =>
    current.isActive("image") ? textAttribute(current, "src") : undefined
  );

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="richTextEditorImageMenu"
      shouldShow={({ editor: current, element }) =>
        !current.isDestroyed &&
        current.isEditable &&
        selectedNodeName(current) === "image" &&
        (current.view.hasFocus() || element.contains(document.activeElement))
      }
      options={menuOptions}
      data-tds="rich-text-editor-image-menu"
    >
      {/* Keyed by the image, so another image starts out of editing */}
      {src !== undefined && <ImageMenuContent key={src} />}
    </BubbleMenu>
  );
};

RichTextEditorImageMenu.displayName = "RichTextEditor.ImageMenu";

export { RichTextEditorImage, RichTextEditorImageMenu };
export type { RichTextEditorImageProps };
