import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactElement } from "react";
import { Separator } from "../Separator";
import { RichTextContent, RichTextEditor } from ".";

const meta = {
  title: "RichTextEditor/Content",
  component: RichTextContent,
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 640 }}>
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RichTextContent>;

export default meta;
type Story = StoryObj<typeof meta>;

// A picture of a harbour, drawn here so the stories need no network
const HARBOUR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><rect width="320" height="160" fill="#3598db"/><rect y="112" width="320" height="48" fill="#2dc26b"/></svg>'
  );

/** What the rich text editor writes */
export const Default: Story = {
  args: {
    html: `<h1>Harbour walk</h1>
<h2>The quay</h2>
<p>From the <a href="https://example.com/quay">quay</a> to the <strong>pier</strong>, as on <a href="/walks">our walks</a>, past the <span style="color: #E03E2D">red</span> buoys, <mark data-color="#FEF08A" style="background-color: #FEF08A">marked on the map</mark>.</p>
<blockquote><p>Bring a coat: the wind turns at four.</p></blockquote>
<ul><li><p>Ferry wharf</p></li><li><p>Customs house</p></li></ul>
<pre><code>start: 151.2093, -33.8688</code></pre>
<figure style="text-align: center;"><img src="${HARBOUR}" alt="The harbour, under a blue sky" width="320" height="160"><figcaption>The harbour from the quay</figcaption></figure>
<table><tbody><tr><th><p>Stop</p></th><th><p>Minutes</p></th></tr><tr><td><p>Ferry wharf</p></td><td><p>0</p></td></tr><tr><td><p>Customs house</p></td><td><p>12</p></td></tr></tbody></table>
<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" allowfullscreen="true"></iframe>
<p style="text-align: right;">Walked in 2026</p>`
  }
};

/** An older editor's HTML: its fonts, sizes, tables and images kept */
export const OldStory: Story = {
  args: {
    html: `<h2>Flood extent</h2>
<p><span style="font-size: 18pt; color: #e03e2d;">January 2026</span></p>
<p style="text-align: center;">Rocklea and Oxley, <strong>worst affected</strong>.</p>
<table style="border-collapse: collapse; width: 100%;" border="1"><tbody><tr><td style="width: 50%;">Suburb</td><td style="width: 50%;">Homes</td></tr><tr><td>Rocklea</td><td>1,200</td></tr></tbody></table>
<p><img src="${HARBOUR}" alt="The harbour" style="max-height: 350px; width: auto;"></p>
<video controls="controls" width="320"><source src="https://example.com/flood.mp4" type="video/mp4"></video>`
  }
};

const WrittenInEditor = (): ReactElement => {
  const [html, setHtml] = useState("");
  return (
    <div className="tds-stack tds-flex-gap-lg">
      <RichTextEditor
        aria-label="Scene"
        placeholder="Write here to see it shown below"
        onValueChange={(_, details) => {
          setHtml(details.html);
        }}
      >
        <RichTextEditor.Shell>
          <RichTextEditor.Toolbar>
            <RichTextEditor.TextStyle />
            <RichTextEditor.ToggleButton command="bold" />
            <RichTextEditor.ToggleButton command="italic" />
            <Separator />
            <RichTextEditor.Link />
            <RichTextEditor.Table />
            <RichTextEditor.Image />
            <RichTextEditor.Video />
            <RichTextEditor.Alignment />
          </RichTextEditor.Toolbar>
          <RichTextEditor.Content />
          <RichTextEditor.LinkMenu />
          <RichTextEditor.TableMenu />
          <RichTextEditor.ImageMenu />
          <RichTextEditor.VideoMenu />
        </RichTextEditor.Shell>
      </RichTextEditor>
      <RichTextContent html={html} />
    </div>
  );
};

/** What the editor writes, shown as it reads */
export const WrittenInTheEditor: Story = {
  args: { html: "" },
  render: () => <WrittenInEditor />
};
