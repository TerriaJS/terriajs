import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CopyIcon,
  EraserIcon,
  LineIcon,
  PolygonIcon,
  RulerMeasureIcon,
  ShapeIcon,
  Share3Icon,
  ZoomIcon,
  ZoomOutIcon
} from "@terria/design-system-icons";
import { Button } from "../Button";
import { ButtonGroup } from "../ButtonGroup";
import { Dropdown } from "../Dropdown";
import { ListBox } from "../ListBox";
import { Select } from "../Select";
import { Separator } from "../Separator";
import { ToggleButton } from "../ToggleButton";
import { ToggleButtonGroup } from "../ToggleButtonGroup";
import { Toolbar } from ".";
import { figmaDesign } from "../../figma";

const meta = {
  title: "Example/Toolbar",
  component: Toolbar,
  parameters: figmaDesign("Toolbar"),
  args: { "aria-label": "Map tools", isAttached: false },
  argTypes: {
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"]
    },
    isAttached: { control: "boolean" }
  }
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

// Drawing tools, any of them on, and actions on what's drawn
const mapTools = (
  <>
    <ToggleButtonGroup aria-label="Draw" selectionMode="multiple">
      <ToggleButton id="line" isIconOnly aria-label="Line">
        <LineIcon />
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="polygon" isIconOnly aria-label="Polygon">
        <PolygonIcon />
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="shape" isIconOnly aria-label="Shape">
        <ShapeIcon />
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="measure" isIconOnly aria-label="Measure">
        <RulerMeasureIcon />
      </ToggleButton>
    </ToggleButtonGroup>
    <Separator />
    <ButtonGroup aria-label="Drawing" variant="tertiary">
      <Button isIconOnly aria-label="Copy">
        <CopyIcon />
      </Button>
      <ButtonGroup.Separator />
      <Button isIconOnly aria-label="Clear">
        <EraserIcon />
      </Button>
    </ButtonGroup>
  </>
);

/** Toggle buttons and buttons in groups, a separator between them. Tab
 * reaches the toolbar once; arrow keys move between its controls */
export const Default: Story = {
  render: (args) => <Toolbar {...args}>{mapTools}</Toolbar>
};

/** Its groups stack and its separators lie across it */
export const Vertical: Story = {
  args: { orientation: "vertical" },
  render: Default.render
};

/** On a raised surface of its own, as over the map */
export const Attached: Story = {
  args: { isAttached: true },
  render: Default.render
};

export const AttachedVertical: Story = {
  args: { isAttached: true, orientation: "vertical" },
  render: Default.render
};

/** Buttons with labels in a group beside icon-only ones */
export const WithButtonGroup: Story = {
  args: { "aria-label": "Map view" },
  render: (args) => (
    <Toolbar {...args}>
      <ButtonGroup aria-label="Zoom" variant="tertiary">
        <Button>
          <ZoomIcon />
          Zoom in
        </Button>
        <ButtonGroup.Separator />
        <Button>
          <ZoomOutIcon />
          Zoom out
        </Button>
      </ButtonGroup>
      <Separator />
      <ToggleButtonGroup
        aria-label="View"
        selectionMode="single"
        defaultSelectedKeys={["3d"]}
      >
        <ToggleButton id="2d">2D</ToggleButton>
        <ToggleButtonGroup.Separator />
        <ToggleButton id="3d">3D</ToggleButton>
      </ToggleButtonGroup>
      <Separator />
      <Button variant="tertiary" isIconOnly aria-label="Share">
        <Share3Icon />
      </Button>
    </Toolbar>
  )
};

const blockStyles = ["Paragraph", "Heading 2", "Heading 3", "Quote"];

/** A text editor's: a select and a menu among the buttons, wrapping onto
 * another row when it's narrow */
export const TextFormatting: Story = {
  args: { "aria-label": "Formatting" },
  render: (args) => (
    <div style={{ inlineSize: 360 }}>
      <Toolbar {...args}>
        <Select aria-label="Text style" defaultValue="Paragraph">
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {blockStyles.map((style) => (
                <ListBox.Item key={style} id={style} textValue={style}>
                  {style}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
        <Separator />
        <ToggleButtonGroup aria-label="Text formats" selectionMode="multiple">
          <ToggleButton id="bold" isIconOnly aria-label="Bold">
            <strong>B</strong>
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="italic" isIconOnly aria-label="Italic">
            <em>I</em>
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="underline" isIconOnly aria-label="Underline">
            <u>U</u>
          </ToggleButton>
        </ToggleButtonGroup>
        <Separator />
        <Dropdown>
          <Button variant="tertiary">Align</Button>
          <Dropdown.Popover>
            <Dropdown.Menu
              selectionMode="single"
              defaultSelectedKeys={["left"]}
            >
              <Dropdown.Item id="left">
                Left
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
              <Dropdown.Item id="center">
                Centre
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
              <Dropdown.Item id="right">
                Right
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </Toolbar>
    </div>
  )
};

/** A group can keep its own way in a vertical toolbar */
export const MixedOrientation: Story = {
  args: { orientation: "vertical", isAttached: true },
  render: (args) => (
    <Toolbar {...args}>
      <ButtonGroup aria-label="Zoom" variant="tertiary">
        <Button isIconOnly aria-label="Zoom in">
          <ZoomIcon />
        </Button>
        <ButtonGroup.Separator />
        <Button isIconOnly aria-label="Zoom out">
          <ZoomOutIcon />
        </Button>
      </ButtonGroup>
      <Separator />
      <ToggleButtonGroup
        aria-label="View"
        orientation="horizontal"
        defaultSelectedKeys={["2d"]}
      >
        <ToggleButton id="2d">2D</ToggleButton>
        <ToggleButtonGroup.Separator />
        <ToggleButton id="3d">3D</ToggleButton>
      </ToggleButtonGroup>
    </Toolbar>
  )
};

/** Its controls disabled, each by its own isDisabled */
export const Disabled: Story = {
  render: (args) => (
    <Toolbar {...args}>
      <ToggleButtonGroup aria-label="Draw" isDisabled>
        <ToggleButton id="line" isIconOnly aria-label="Line">
          <LineIcon />
        </ToggleButton>
        <ToggleButtonGroup.Separator />
        <ToggleButton id="polygon" isIconOnly aria-label="Polygon">
          <PolygonIcon />
        </ToggleButton>
      </ToggleButtonGroup>
      <Separator />
      <ButtonGroup aria-label="Drawing" variant="tertiary" isDisabled>
        <Button isIconOnly aria-label="Copy">
          <CopyIcon />
        </Button>
        <ButtonGroup.Separator />
        <Button isIconOnly aria-label="Clear">
          <EraserIcon />
        </Button>
      </ButtonGroup>
    </Toolbar>
  )
};
