import { EditIcon, TrashIcon, VideoIcon } from "@terria/design-system-icons";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import { useLocale } from "react-aria-components/I18nProvider";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { Button } from "../Button";
import { Description, FieldError, Label, TextField } from "../Field";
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
import { canStyleBlocks, selectedNodeName } from "./selectionState";
import { Tip, type ToolbarButtonProps } from "./RichTextEditorToolbar";
import { embedAddressOf } from "./videoEmbed";

type VideoTarget = { link: string; title: string };

const textAttribute = (editor: Editor, name: string): string => {
  const value: unknown = editor.getAttributes("videoEmbed")[name];
  return typeof value === "string" ? value : "";
};

// The selected video's address and title, or none for a new one
const videoTargetOf = (editor: Editor): VideoTarget =>
  editor.isActive("videoEmbed")
    ? {
        link: textAttribute(editor, "src"),
        title: textAttribute(editor, "title")
      }
    : { link: "", title: "" };

// Changes the selected video, or embeds one where the selection is
const applyVideo = (editor: Editor, src: string, title: string): void => {
  const attrs = { src, title: title.trim() || null };
  const chain = editor.chain().focus();
  if (editor.isActive("videoEmbed")) {
    chain.updateAttributes("videoEmbed", attrs).run();
    return;
  }
  chain.insertContent({ type: "videoEmbed", attrs }).run();
};

type VideoFormProps = {
  initial: VideoTarget;
  onApply: (src: string, title: string) => void;
  onCancel?: () => void;
};

// A link to a video from one of the editor's sites, and the video's title,
// applied on Enter or Apply; a link from anywhere else is turned down,
// naming the sites. Escape cancels it, where it can be
const VideoForm = ({
  initial,
  onApply,
  onCancel
}: VideoFormProps): ReactElement => {
  const strings = useLocalizedStrings();
  const { locale } = useLocale();
  const { videoProviders } = useRichTextEditor();
  const [link, setLink] = useState(initial.link);
  const [title, setTitle] = useState(initial.title);
  const src = embedAddressOf(link, videoProviders);
  const sites = new Intl.ListFormat(locale, { type: "disjunction" }).format(
    videoProviders.map((provider) => provider.name)
  );
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && onCancel) {
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <form
      data-tds="rich-text-editor-video-form"
      className="tds-stack tds-flex-gap-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (src) onApply(src, title);
      }}
    >
      <TextField
        value={link}
        onChange={setLink}
        isInvalid={link.trim() !== "" && src === undefined}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Only once the user has opened the form, to type the link they opened it for
        autoFocus
      >
        <Label>{strings.format("richTextEditor.videoAddress")}</Label>
        <Input type="url" onKeyDown={onKeyDown} />
        <FieldError>
          {strings.format("richTextEditor.videoAddressError", { sites })}
        </FieldError>
      </TextField>
      <TextField value={title} onChange={setTitle}>
        <Label>{strings.format("richTextEditor.videoTitle")}</Label>
        <Input onKeyDown={onKeyDown} />
        <Description>
          {strings.format("richTextEditor.videoTitleHint")}
        </Description>
      </TextField>
      <div className="tds-row tds-justify-end tds-flex-gap-sm">
        {onCancel && (
          <Button size="sm" variant="tertiary" onPress={onCancel}>
            {strings.format("richTextEditor.cancel")}
          </Button>
        )}
        <Button size="sm" type="submit" isDisabled={src === undefined}>
          {strings.format("richTextEditor.apply")}
        </Button>
      </div>
    </form>
  );
};

type RichTextEditorVideoProps = Omit<ToolbarButtonProps, "children">;

// Embeds a video from its link, or edits the selected one:
// pressed while a video is selected
const RichTextEditorVideo = ({
  "aria-label": ariaLabel,
  tooltip
}: RichTextEditorVideoProps): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isOpen, setIsOpen] = useEditingPopover();
  const isVideo = useRichTextEditorState((current) =>
    current.isActive("videoEmbed")
  );
  // Its own kind edited, or inserted between paragraphs, not in a caption
  const canInsert = useRichTextEditorState(
    (current) =>
      canStyleBlocks(current) || selectedNodeName(current) === "videoEmbed"
  );
  const name = ariaLabel ?? strings.format("richTextEditor.video");

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Tip label={tooltip ?? name}>
        <ToggleButton
          variant="ghost"
          size="sm"
          isIconOnly
          aria-label={name}
          isSelected={isVideo}
          isDisabled={isDisabled || isReadOnly || !canInsert}
        >
          <VideoIcon size="sm" />
        </ToggleButton>
      </Tip>
      <Popover.Content placement="bottom">
        <Popover.Dialog aria-label={name}>
          <VideoForm
            initial={videoTargetOf(editor)}
            onApply={(src, title) => {
              applyVideo(editor, src, title);
              setIsOpen(false);
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

RichTextEditorVideo.displayName = "RichTextEditor.Video";

// What can be done with the selected video: edit its link and title, or
// remove it. Editing shows its form instead
const VideoMenuContent = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const strings = useLocalizedStrings();
  const [isEditing, setIsEditing] = useState(false);
  const editLabel = strings.format("richTextEditor.editVideo");
  const removeLabel = strings.format("richTextEditor.removeVideo");

  if (isEditing) {
    return (
      <VideoForm
        initial={videoTargetOf(editor)}
        onApply={(src, title) => {
          applyVideo(editor, src, title);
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
      aria-label={strings.format("richTextEditor.videoOptions")}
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

// Floats by the selected video, as long as the text can be edited
const RichTextEditorVideoMenu = (): ReactElement => {
  const { editor } = useRichTextEditor();
  const menuOptions = useMenuOptions();
  const src = useRichTextEditorState((current) =>
    current.isActive("videoEmbed") ? textAttribute(current, "src") : undefined
  );

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="richTextEditorVideoMenu"
      shouldShow={({ editor: current, element }) =>
        !current.isDestroyed &&
        current.isEditable &&
        current.isActive("videoEmbed") &&
        (current.view.hasFocus() || element.contains(document.activeElement))
      }
      options={menuOptions}
      data-tds="rich-text-editor-video-menu"
    >
      {/* Keyed by the video, so another video starts out of editing */}
      {src !== undefined && <VideoMenuContent key={src} />}
    </BubbleMenu>
  );
};

RichTextEditorVideoMenu.displayName = "RichTextEditor.VideoMenu";

export { RichTextEditorVideo, RichTextEditorVideoMenu };
export type { RichTextEditorVideoProps };
