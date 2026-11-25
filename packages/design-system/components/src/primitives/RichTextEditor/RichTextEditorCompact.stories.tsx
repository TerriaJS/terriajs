import type { Meta, StoryObj } from "@storybook/react-vite";
import { DotsIcon } from "@terria/design-system-icons";
import { Separator } from "../Separator";
import { RichTextEditor } from ".";

const meta = {
  title: "RichTextEditor/Compact",
  component: RichTextEditor,
  args: { "aria-label": "Scene description", children: null }
} satisfies Meta<typeof RichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

const sample = `<h2>Harbour walk</h2>
<p>From the <strong>quay</strong> to the <em>lighthouse</em>, along the old tram line, past the <a href="https://example.com/ferry">ferry wharf</a>.</p>
<ul><li><p>Ferry wharf</p></li><li><p>Customs house</p></li></ul>`;

/** The editor in a narrow panel, its toolbar on one row: what the paragraph
 * is, lists too, in TextStyle's menu, its button showing the chosen style's
 * icon, and the formats used less in a CommandMenu. Bold and italic, the
 * colours, alignment, link, image and table keep their buttons */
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
          <RichTextEditor.TextStyle headings={[1, 2, 3]} />
          <RichTextEditor.ToolbarGroup aria-label="Text formats">
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
            <RichTextEditor.CommandMenu
              aria-label="More formatting"
              icon={<DotsIcon size="sm" />}
              items={[
                "underline",
                "strike",
                "code",
                "subscript",
                "superscript"
              ]}
            />
          </RichTextEditor.ToolbarGroup>
          <RichTextEditor.TextColor />
          <RichTextEditor.HighlightColor />
          <RichTextEditor.Alignment />
          <RichTextEditor.Link />
          <RichTextEditor.Image />
          <RichTextEditor.Table />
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
          <RichTextEditor.TextStyle headings={[1, 2, 3]} />
          <Separator />
          <RichTextEditor.ToolbarGroup aria-label="Text formats">
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
            <RichTextEditor.ToggleButton command="underline" />
            <RichTextEditor.CommandMenu
              aria-label="More formatting"
              icon={<DotsIcon size="sm" />}
              items={["strike", "code", "subscript", "superscript"]}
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
          <RichTextEditor.Table />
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
