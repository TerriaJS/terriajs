import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactElement } from "react";
import { ListBox } from "../ListBox";
import { Select } from "../Select";
import { Separator } from "../Separator";
import { Surface } from "../Surface";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
  type RichTextEditorValue
} from ".";

const meta = {
  title: "RichTextEditor",
  component: RichTextEditor,
  args: {
    "aria-label": "Description",
    placeholder: "Start writing…",
    isDisabled: false,
    isReadOnly: false,
    children: null
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 640 }}>
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

// A picture of a harbour, drawn here so the stories need no network
const HARBOUR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><rect width="320" height="160" fill="#3598db"/><rect y="112" width="320" height="48" fill="#2dc26b"/></svg>'
  );

const sample = `<h1>Harbour walk</h1>
<h2>The quay</h2>
<p>From the <a href="https://example.com/quay">quay</a> and the <strong>pier</strong> to the <em>lighthouse</em>, past the <span style="color: #E03E2D">red</span> buoys, <mark data-color="#FEF08A" style="background-color: #FEF08A">marked on the map</mark>, along the old tram line.</p>
<blockquote><p>Bring a coat: the wind turns at four.</p></blockquote>
<ul><li><p>Ferry wharf</p></li><li><p>Customs house</p></li></ul>
<pre><code>start: 151.2093, -33.8688</code></pre>
<figure><img src="${HARBOUR}" alt="The harbour, under a blue sky" width="320" height="160"><figcaption>The harbour from the quay</figcaption></figure>
<table><tbody><tr><th><p>Stop</p></th><th><p>Minutes</p></th></tr><tr><td><p>Ferry wharf</p></td><td><p>0</p></td></tr><tr><td><p>Customs house</p></td><td><p>12</p></td></tr></tbody></table>`;

// Every built-in control, in groups divided as HeroUI Pro's are
const toolbar = (
  <RichTextEditor.Toolbar>
    <RichTextEditor.ToolbarGroup aria-label="History">
      <RichTextEditor.ActionButton action="undo" />
      <RichTextEditor.ActionButton action="redo" />
    </RichTextEditor.ToolbarGroup>
    <Separator />
    <RichTextEditor.ToolbarGroup aria-label="Text formats">
      <RichTextEditor.ToggleButton command="bold" />
      <RichTextEditor.ToggleButton command="italic" />
      <RichTextEditor.ToggleButton command="underline" />
      <RichTextEditor.ToggleButton command="strike" />
      <RichTextEditor.ToggleButton command="code" />
      <RichTextEditor.ToggleButton command="subscript" />
      <RichTextEditor.ToggleButton command="superscript" />
    </RichTextEditor.ToolbarGroup>
    <RichTextEditor.TextColor />
    <RichTextEditor.HighlightColor />
    <RichTextEditor.Link />
    <RichTextEditor.Table />
    <RichTextEditor.Image />
    <RichTextEditor.Video />
    <RichTextEditor.Alignment />
    <Separator />
    <RichTextEditor.ToolbarGroup aria-label="Blocks">
      <RichTextEditor.ToggleButton command="heading-1" />
      <RichTextEditor.ToggleButton command="heading-2" />
      <RichTextEditor.ToggleButton command="heading-3" />
      <RichTextEditor.ToggleButton command="blockquote" />
      <RichTextEditor.ToggleButton command="codeBlock" />
    </RichTextEditor.ToolbarGroup>
    <Separator />
    <RichTextEditor.ToolbarGroup aria-label="Lists">
      <RichTextEditor.ToggleButton command="bulletList" />
      <RichTextEditor.ToggleButton command="orderedList" />
    </RichTextEditor.ToolbarGroup>
    <Separator />
    <RichTextEditor.ToolbarGroup aria-label="Clear">
      <RichTextEditor.ActionButton action="clearFormatting" />
      <RichTextEditor.ActionButton action="clearContent" />
    </RichTextEditor.ToolbarGroup>
  </RichTextEditor.Toolbar>
);

/** A toolbar of plain buttons over the text, which scrolls once it's long,
 * and a footer with its count */
export const Default: Story = {
  args: { defaultValue: sample },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        {toolbar}
        <RichTextEditor.Content />
        <RichTextEditor.LinkMenu />
        <RichTextEditor.TableMenu />
        <RichTextEditor.ImageMenu />
        <RichTextEditor.VideoMenu />
        <RichTextEditor.Footer>
          <span>Saved with the story</span>
          <RichTextEditor.CharacterCount showWords />
        </RichTextEditor.Footer>
      </RichTextEditor.Shell>
    </RichTextEditor>
  )
};

/** On a surface, a modal or a drawer */
export const Secondary: Story = {
  args: { defaultValue: sample },
  render: (args) => (
    <Surface className="tds-p-lg">
      <RichTextEditor {...args}>
        <RichTextEditor.Shell variant="secondary">
          {toolbar}
          <RichTextEditor.Content />
          <RichTextEditor.LinkMenu />
          <RichTextEditor.TableMenu />
          <RichTextEditor.ImageMenu />
          <RichTextEditor.VideoMenu />
        </RichTextEditor.Shell>
      </RichTextEditor>
    </Surface>
  )
};

/** Shown, and announced, while it's empty */
export const Placeholder: Story = {
  args: { placeholder: "Describe this scene" },
  render: Default.render
};

/** Counts towards its maximum, and stops there */
export const CharacterCount: Story = {
  args: { maxLength: 140, defaultValue: "<p>A short caption.</p>" },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        <RichTextEditor.Content />
        <RichTextEditor.LinkMenu />
        <RichTextEditor.TableMenu />
        <RichTextEditor.ImageMenu />
        <RichTextEditor.VideoMenu />
        <RichTextEditor.Footer>
          <RichTextEditor.CharacterCount />
        </RichTextEditor.Footer>
      </RichTextEditor.Shell>
    </RichTextEditor>
  )
};

const HEADING_LEVELS = [1, 2, 3] as const;

const BLOCK_STYLES = [
  { id: "paragraph", label: "Paragraph" },
  { id: "1", label: "Heading 1" },
  { id: "2", label: "Heading 2" },
  { id: "3", label: "Heading 3" }
] as const;

// A paragraph style select, made from the design system's Select and the
// editor's own state and commands
const BlockStyle = (): ReactElement => {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const current = useRichTextEditorState((state) => {
    const level = [1, 2, 3].find((each) =>
      state.isActive("heading", { level: each })
    );
    return level === undefined ? "paragraph" : String(level);
  });
  return (
    <Select
      aria-label="Text style"
      value={current}
      isDisabled={isDisabled || isReadOnly}
      onChange={(id) => {
        const chain = editor.chain().focus();
        const level = HEADING_LEVELS.find((each) => String(each) === id);
        if (level) {
          chain.setHeading({ level }).run();
          return;
        }
        chain.setParagraph().run();
      }}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {BLOCK_STYLES.map(({ id, label }) => (
            <ListBox.Item key={id} id={id} textValue={label}>
              {label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
};

/** Alignment as buttons, for a toolbar with room for them */
export const AlignmentButtons: Story = {
  args: {
    defaultValue: '<p style="text-align: center;">A centred caption.</p>'
  },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        <RichTextEditor.Toolbar>
          <RichTextEditor.ToolbarGroup aria-label="Alignment">
            <RichTextEditor.ToggleButton command="align-left" />
            <RichTextEditor.ToggleButton command="align-center" />
            <RichTextEditor.ToggleButton command="align-right" />
            <RichTextEditor.ToggleButton command="align-justify" />
          </RichTextEditor.ToolbarGroup>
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

/** An app's own controls beside the built-in ones: a select from the editor's
 * state, and a command button of its own */
export const CustomComposition: Story = {
  args: { defaultValue: sample },
  render: (args) => (
    <RichTextEditor {...args}>
      <RichTextEditor.Shell>
        <RichTextEditor.Toolbar>
          <BlockStyle />
          <Separator />
          <RichTextEditor.ToolbarGroup aria-label="Text formats">
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
          </RichTextEditor.ToolbarGroup>
          <Separator />
          <RichTextEditor.CommandButton
            aria-label="Insert today's date"
            onCommand={(editor) =>
              editor
                .chain()
                .insertContent(new Date().toLocaleDateString())
                .run()
            }
          >
            <span aria-hidden>📅</span>
          </RichTextEditor.CommandButton>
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

export const Disabled: Story = {
  args: { defaultValue: sample, isDisabled: true },
  render: Default.render
};

/** Focusable and readable, but not editable */
export const ReadOnly: Story = {
  args: { defaultValue: sample, isReadOnly: true },
  render: Default.render
};

/** Its JSON kept by the app, as it changes */
export const Controlled: Story = {
  render: (args) => {
    const Controlled = (): ReactElement => {
      const [value, setValue] = useState<RichTextEditorValue>({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Edit me, and watch the JSON." }]
          }
        ]
      });
      return (
        <div className="tds-stack tds-flex-gap-md">
          <RichTextEditor {...args} value={value} onValueChange={setValue}>
            <RichTextEditor.Shell>
              {toolbar}
              <RichTextEditor.Content />
              <RichTextEditor.LinkMenu />
              <RichTextEditor.TableMenu />
              <RichTextEditor.ImageMenu />
              <RichTextEditor.VideoMenu />
            </RichTextEditor.Shell>
          </RichTextEditor>
          <pre className="tds-body-xs">{JSON.stringify(value, null, 2)}</pre>
        </div>
      );
    };
    return <Controlled />;
  }
};
