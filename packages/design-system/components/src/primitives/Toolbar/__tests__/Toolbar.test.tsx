import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { Toolbar, type ToolbarProps } from "..";
import { Button } from "../../Button";
import { ButtonGroup } from "../../ButtonGroup";
import { Separator } from "../../Separator";
import { ToggleButton } from "../../ToggleButton";
import { ToggleButtonGroup } from "../../ToggleButtonGroup";

const Formatting = (props: Partial<ToolbarProps>): ReactElement => (
  <Toolbar aria-label="Formatting" {...props}>
    <ToggleButtonGroup aria-label="Style" selectionMode="multiple">
      <ToggleButton id="bold" aria-label="Bold">
        B
      </ToggleButton>
      <ToggleButtonGroup.Separator />
      <ToggleButton id="italic" aria-label="Italic">
        I
      </ToggleButton>
    </ToggleButtonGroup>
    <Separator />
    <ButtonGroup aria-label="History">
      <Button aria-label="Undo">Undo</Button>
      <ButtonGroup.Separator />
      <Button aria-label="Redo">Redo</Button>
    </ButtonGroup>
  </Toolbar>
);

describe("Toolbar", () => {
  it("is a toolbar named by its label", async () => {
    const screen = await render(<Formatting />);

    await expect
      .element(screen.getByRole("toolbar", { name: "Formatting" }))
      .toBeInTheDocument();
  });

  it("is one tab stop, with arrow keys moving between its controls across its groups", async () => {
    const screen = await render(
      <>
        <Formatting />
        <button type="button">After</button>
      </>
    );

    await userEvent.tab();
    await expect.element(screen.getByLabelText("Bold")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(screen.getByLabelText("Italic")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(screen.getByLabelText("Undo")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(screen.getByLabelText("Italic")).toHaveFocus();
    await userEvent.tab();
    await expect.element(screen.getByText("After")).toHaveFocus();
  });

  it("moves between a vertical toolbar's controls with the up and down arrows", async () => {
    const screen = await render(<Formatting orientation="vertical" />);

    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(screen.getByLabelText("Italic")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(screen.getByLabelText("Undo")).toHaveFocus();
  });

  it("names its groups", async () => {
    const screen = await render(<Formatting />);

    await expect
      .element(screen.getByRole("group", { name: "History" }))
      .toBeInTheDocument();
  });

  it("divides a horizontal toolbar with vertical separators", async () => {
    const screen = await render(<Formatting />);

    await expect
      .element(screen.getByRole("separator"))
      .toHaveAttribute("aria-orientation", "vertical");
  });

  it("divides a vertical toolbar with horizontal separators", async () => {
    const screen = await render(<Formatting orientation="vertical" />);

    // A horizontal separator is the default, which leaves the attribute out
    await expect
      .element(screen.getByRole("separator"))
      .not.toHaveAttribute("aria-orientation", "vertical");
  });

  it("stacks its button groups in a vertical toolbar, unless they're told otherwise", async () => {
    const screen = await render(
      <Toolbar aria-label="Tools" orientation="vertical">
        <ButtonGroup aria-label="Zoom">
          <Button>In</Button>
          <Button>Out</Button>
        </ButtonGroup>
        <ButtonGroup aria-label="Pan" orientation="horizontal">
          <Button>Left</Button>
          <Button>Right</Button>
        </ButtonGroup>
      </Toolbar>
    );
    const top = (name: string): number =>
      screen.getByRole("button", { name }).element().getBoundingClientRect()
        .top;

    expect(top("Out")).toBeGreaterThan(top("In"));
    expect(top("Right")).toBe(top("Left"));
  });

  it("stacks its toggle button groups in a vertical toolbar", async () => {
    const screen = await render(<Formatting orientation="vertical" />);
    const top = (name: string): number =>
      screen.getByLabelText(name).element().getBoundingClientRect().top;

    expect(top("Italic")).toBeGreaterThan(top("Bold"));
  });

  it("sits on a surface of its own when attached", async () => {
    const screen = await render(<Formatting isAttached />);
    const style = getComputedStyle(screen.getByRole("toolbar").element());

    expect(style.boxShadow).not.toBe("none");
    expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  });

  it("has no surface of its own unless attached", async () => {
    const screen = await render(<Formatting />);
    const style = getComputedStyle(screen.getByRole("toolbar").element());

    expect(style.boxShadow).toBe("none");
    expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });
});
