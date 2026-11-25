import type { ReactElement } from "react";
import { describe, it } from "vitest";
import { render } from "vitest-browser-react";
import { snap } from "../../../visual";
import { Toolbar, type ToolbarProps } from "..";
import { Button } from "../../Button";
import { ButtonGroup } from "../../ButtonGroup";
import { Separator } from "../../Separator";
import { ToggleButton } from "../../ToggleButton";
import { ToggleButtonGroup } from "../../ToggleButtonGroup";
import "./toolbar.visual.css";

// The Figma Toolbar's content: four toggle buttons, a separator and two
// buttons, each joined in its group
const tools = (props: Partial<ToolbarProps> = {}): ReactElement => (
  <Toolbar aria-label="Map tools" {...props}>
    <ToggleButtonGroup
      aria-label="Draw"
      selectionMode="multiple"
      defaultSelectedKeys={["b"]}
    >
      <ToggleButton id="a" isIconOnly aria-label="A">
        A
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="b" isIconOnly aria-label="B">
        B
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="c" isIconOnly aria-label="C">
        C
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="d" isIconOnly aria-label="D">
        D
      </ToggleButton>
    </ToggleButtonGroup>
    <Separator />
    <ButtonGroup aria-label="Actions" variant="tertiary">
      <Button isIconOnly aria-label="E">
        E
      </Button>
      <ButtonGroup.Separator />
      <Button isIconOnly aria-label="F">
        F
      </Button>
    </ButtonGroup>
  </Toolbar>
);

describe("Toolbar", () => {
  it("horizontal", async () => {
    await render(tools());
    await snap();
  });

  it("vertical", async () => {
    await render(tools({ orientation: "vertical" }));
    await snap();
  });

  it("attached", async () => {
    await render(
      <div className="toolbar-visual-backdrop">
        {tools({ isAttached: true })}
      </div>
    );
    await snap();
  });

  it("attached vertical", async () => {
    await render(
      <div className="toolbar-visual-backdrop">
        {tools({ isAttached: true, orientation: "vertical" })}
      </div>
    );
    await snap();
  });

  it("wraps when its controls don't fit", async () => {
    await render(<div className="toolbar-visual-narrow">{tools()}</div>);
    await snap();
  });
});
