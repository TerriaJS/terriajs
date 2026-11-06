import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Slot, UISlotsProvider } from "../Slots";

const Default = (): ReactElement => <p>Default panel</p>;
const Branded = (): ReactElement => <p>Branded panel</p>;
const Nested = (): ReactElement => <p>Nested panel</p>;

describe("UI slots", () => {
  it("fill a slot with its default unless given a replacement", async () => {
    const screen = await render(
      <Slot name="SidePanel" defaultComponent={Default} />
    );

    await expect.element(screen.getByText("Default panel")).toBeVisible();
  });

  it("fill a slot with the replacement an app gives", async () => {
    const screen = await render(
      <UISlotsProvider slots={{ SidePanel: Branded }}>
        <Slot name="SidePanel" defaultComponent={Default} />
      </UISlotsProvider>
    );

    await expect.element(screen.getByText("Branded panel")).toBeVisible();
    expect(screen.getByText("Default panel").query()).toBeNull();
  });

  it("let a nested provider replace a slot only inside it", async () => {
    const screen = await render(
      <UISlotsProvider slots={{ SidePanel: Branded }}>
        <Slot name="SidePanel" defaultComponent={Default} />
        <UISlotsProvider slots={{ SidePanel: Nested }}>
          <Slot name="SidePanel" defaultComponent={Default} />
        </UISlotsProvider>
      </UISlotsProvider>
    );

    await expect.element(screen.getByText("Branded panel")).toBeVisible();
    await expect.element(screen.getByText("Nested panel")).toBeVisible();
  });

  it("keep the default for a slot given as undefined", async () => {
    const screen = await render(
      <UISlotsProvider slots={{ SidePanel: undefined }}>
        <Slot name="SidePanel" defaultComponent={Default} />
      </UISlotsProvider>
    );

    await expect.element(screen.getByText("Default panel")).toBeVisible();
  });

  // Rather than rendering itself without end
  it("fill a slot with its default inside its own replacement", async () => {
    const Wrapping = (): ReactElement => (
      <section>
        <p>Our search</p>
        <Slot name="SidePanel" defaultComponent={Default} />
      </section>
    );
    const screen = await render(
      <UISlotsProvider slots={{ SidePanel: Wrapping }}>
        <Slot name="SidePanel" defaultComponent={Default} />
      </UISlotsProvider>
    );

    await expect.element(screen.getByText("Our search")).toBeVisible();
    await expect.element(screen.getByText("Default panel")).toBeVisible();
  });

  it("only take a replacement or default with the slot's props", () => {
    const WrongProps = (props: { layerId: string }): ReactElement => (
      <p>{props.layerId}</p>
    );
    // @ts-expect-error A replacement must take the slot's own props
    const slots = <UISlotsProvider slots={{ SidePanel: WrongProps }} />;
    // @ts-expect-error A default must take the slot's own props
    const slot = <Slot name="SidePanel" defaultComponent={WrongProps} />;
    expect([slots, slot]).toBeTruthy();
  });
});
