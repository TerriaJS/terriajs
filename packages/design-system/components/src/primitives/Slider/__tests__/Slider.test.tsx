import { I18nProvider } from "react-aria-components/I18nProvider";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { Label } from "../../Field";
import { Slider, SliderPrimitive } from "..";

describe("Slider", () => {
  it("is a slider named by its label, showing its value", async () => {
    const screen = await render(<Slider label="Opacity" defaultValue={30} />);

    await expect
      .element(screen.getByRole("slider", { name: "Opacity" }))
      .toHaveValue("30");
    await expect.element(screen.getByRole("status")).toHaveTextContent("30");
  });

  it("moves by its step with the arrow keys", async () => {
    const onChange = vi.fn();
    const screen = await render(
      <Slider label="Opacity" defaultValue={30} step={10} onChange={onChange} />
    );

    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");

    expect(onChange).toHaveBeenLastCalledWith(40);
    await expect.element(screen.getByRole("status")).toHaveTextContent("40");
  });

  it("has a thumb for each end of a range", async () => {
    const screen = await render(
      <Slider label="Year" defaultValue={[20, 80]} />
    );

    expect(screen.getByRole("slider").elements()).toHaveLength(2);
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("20 – 80");
  });

  it("names each thumb of a range, with the slider's label", async () => {
    const screen = await render(
      <Slider
        label="Year"
        defaultValue={[20, 80]}
        thumbLabels={["From", "To"]}
      />
    );

    await expect
      .element(screen.getByRole("slider", { name: "From Year" }))
      .toHaveValue("20");
    await expect
      .element(screen.getByRole("slider", { name: "To Year" }))
      .toHaveValue("80");
  });

  it("fills the track between a range's thumbs", async () => {
    const screen = await render(
      <Slider label="Year" defaultValue={[20, 80]} />
    );
    const fill = screen.container.querySelector<HTMLElement>(
      "[data-tds='slider-fill']"
    );

    expect(fill?.style.insetInlineStart).toBe("20%");
    expect(fill?.style.width).toBe("60%");
  });

  it("sets the value under the pointer when its track is pressed", async () => {
    const thumbCentre = (
      screen: Awaited<ReturnType<typeof render>>
    ): number => {
      const rect = screen
        .getByRole("slider")
        .element()
        .closest("[data-tds='slider-thumb']")
        ?.getBoundingClientRect();
      return (rect?.left ?? 0) + (rect?.width ?? 0) / 2;
    };
    const screen = await render(<Slider label="Opacity" value={0} />);
    const atMin = thumbCentre(screen);
    await screen.rerender(<Slider label="Opacity" value={100} />);
    const atMax = thumbCentre(screen);
    const onChange = vi.fn();
    await screen.rerender(
      <Slider label="Opacity" defaultValue={0} onChange={onChange} />
    );
    const track = screen.container.querySelector<HTMLElement>(
      "[data-tds='slider-track']"
    );
    if (track === null) throw new Error("The slider has no track");
    const trackRect = track.getBoundingClientRect();

    // Where the design draws 75: three quarters of the way between the
    // thumb's centres at the two ends
    await userEvent.click(track, {
      position: {
        x: atMin + (atMax - atMin) * 0.75 - trackRect.left,
        y: trackRect.height / 2
      }
    });

    expect(onChange).toHaveBeenLastCalledWith(75);
  });

  it("marks each step with a tick when asked", async () => {
    const screen = await render(
      <Slider label="Opacity" defaultValue={50} step={25} showSteps />
    );

    expect(
      screen.container.querySelectorAll("[data-tds='slider-tick']")
    ).toHaveLength(5);
  });

  it("ticks only the values it's given, among finer steps", async () => {
    const screen = await render(
      <Slider
        label="Quality"
        minValue={1}
        maxValue={3}
        step={0.1}
        defaultValue={2}
        showSteps={[2]}
      />
    );

    const ticks = [
      ...screen.container.querySelectorAll<HTMLElement>(
        "[data-tds='slider-tick']"
      )
    ];
    expect(ticks).toHaveLength(1);
    expect(ticks[0]?.style.insetInlineStart).toBe("50%");
  });

  it("marks the ticks the fill covers", async () => {
    const screen = await render(
      <Slider label="Year" defaultValue={[25, 75]} step={25} showSteps />
    );
    const filled = [
      ...screen.container.querySelectorAll("[data-tds='slider-tick']")
    ].map((tick) => tick.hasAttribute("data-tds-filled"));

    expect(filled).toEqual([false, true, true, true, false]);
  });

  it("has no ticks unless asked", async () => {
    const screen = await render(
      <Slider label="Opacity" defaultValue={50} step={25} />
    );

    expect(
      screen.container.querySelector("[data-tds='slider-tick']")
    ).toBeNull();
  });

  it("labels marked values in the slider's format", async () => {
    const screen = await render(
      <Slider
        label="Opacity"
        defaultValue={0.5}
        maxValue={1}
        step={0.1}
        formatOptions={{ style: "percent" }}
        marks={[0.2, 0.5, 0.8]}
      />
    );

    await expect.element(screen.getByText("20%")).toBeVisible();
    await expect.element(screen.getByText("80%")).toBeVisible();
  });

  it("uses a mark's own label when it has one", async () => {
    const screen = await render(
      <Slider
        label="Zoom"
        defaultValue={5}
        maxValue={10}
        marks={[
          { value: 0, label: "World" },
          { value: 10, label: "Street" }
        ]}
      />
    );

    await expect.element(screen.getByText("Street")).toBeVisible();
  });

  it("centres a mark under the thumb at the same value", async () => {
    const screen = await render(
      <Slider
        label="Opacity"
        defaultValue={30}
        marks={[30]}
        showValue={false}
      />
    );
    const centre = (element: Element | null | undefined): number => {
      const rect = element?.getBoundingClientRect();
      return (rect?.left ?? 0) + (rect?.width ?? 0) / 2;
    };
    const thumb = screen
      .getByRole("slider")
      .element()
      .closest("[data-tds='slider-thumb']");
    const mark = screen.getByText("30", { exact: true }).element();

    expect(Math.abs(centre(mark) - centre(thumb))).toBeLessThan(1);
  });

  // React Aria places thumbs by the locale's direction, so the marks follow
  // it too, even where the page sets no dir
  it("keeps a mark under its thumb in a right-to-left locale", async () => {
    const screen = await render(
      <I18nProvider locale="he-IL">
        <Slider
          label="Opacity"
          defaultValue={30}
          marks={[30]}
          showValue={false}
        />
      </I18nProvider>
    );
    const centre = (element: Element | null | undefined): number => {
      const rect = element?.getBoundingClientRect();
      return (rect?.left ?? 0) + (rect?.width ?? 0) / 2;
    };
    const thumb = screen
      .getByRole("slider")
      .element()
      .closest("[data-tds='slider-thumb']");
    const mark = screen.getByText("30", { exact: true }).element();

    expect(Math.abs(centre(mark) - centre(thumb))).toBeLessThan(1);
  });

  it("shows the thumb's value in a tooltip while it has keyboard focus", async () => {
    const screen = await render(
      <Slider
        label="Opacity"
        defaultValue={30}
        step={10}
        showValue={false}
        showTooltip
      />
    );

    await userEvent.tab();
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("30");

    await userEvent.keyboard("{ArrowRight}");
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("40");
  });

  it("hides its tooltip on Escape, until the thumb is used again", async () => {
    const screen = await render(
      <Slider
        label="Opacity"
        defaultValue={30}
        step={10}
        showValue={false}
        showTooltip
      />
    );

    await userEvent.tab();
    await expect.element(screen.getByRole("tooltip")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(screen.getByRole("tooltip")).not.toBeInTheDocument();

    await userEvent.keyboard("{ArrowRight}");
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("40");
  });

  it("hides a hovered thumb's tooltip on Escape, without showing the focused one's", async () => {
    const screen = await render(
      <Slider label="Year" defaultValue={[20, 80]} showTooltip />
    );
    const [from, to] = screen.container.querySelectorAll<HTMLElement>(
      '[data-tds="slider-thumb"]'
    );
    if (!from || !to) throw new Error("No thumbs");

    // Focused by a press, which doesn't show its tooltip, then the other hovered
    await userEvent.click(from);
    await userEvent.hover(to);
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("80");
    await userEvent.keyboard("{Escape}");

    await expect.element(screen.getByRole("tooltip")).not.toBeInTheDocument();
    // The pointer stays put, and would hover the next test's thumb there
    await userEvent.unhover(to);
  });

  describe("its thumb's halo, as in the design", () => {
    // A 4px ring in the theme's strong surface tint, as the computed shadow
    // gives it
    const tintHalo = (): string => {
      const probe = document.createElement("span");
      probe.style.color = "var(--terria-ds-surface-tint-strong)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return `${color} 0px 0px 0px 4px`;
    };
    const thumbOf = (container: HTMLElement): HTMLElement => {
      const thumb = container.querySelector<HTMLElement>(
        '[data-tds="slider-thumb"]'
      );
      if (!thumb) throw new Error("No thumb");
      return thumb;
    };

    it.each(["compact", "slim"] as const)(
      "rings a %s thumb with a neutral halo while the pointer's over it",
      async (variant) => {
        const screen = await render(
          <Slider label="Opacity" defaultValue={30} variant={variant} />
        );
        const thumb = thumbOf(screen.container);

        await userEvent.hover(thumb);

        await expect
          .poll(() => getComputedStyle(thumb).boxShadow)
          .toBe(tintHalo());
        await userEvent.unhover(thumb);
      }
    );

    it("keeps the halo while the thumb's dragged", async () => {
      const screen = await render(<Slider label="Opacity" defaultValue={30} />);
      const thumb = thumbOf(screen.container);
      const { left, top, width, height } = thumb.getBoundingClientRect();
      const at = { clientX: left + width / 2, clientY: top + height / 2 };

      thumb.dispatchEvent(
        new PointerEvent("pointerdown", {
          ...at,
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          button: 0,
          buttons: 1
        })
      );
      await expect.poll(() => thumb.hasAttribute("data-dragging")).toBe(true);

      await expect
        .poll(() => getComputedStyle(thumb).boxShadow)
        .toBe(tintHalo());
      window.dispatchEvent(
        new PointerEvent("pointerup", {
          ...at,
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          button: 0
        })
      );
    });
  });

  it("lines its value up with its label, at the label's line height", async () => {
    const screen = await render(<Slider label="Opacity" defaultValue={30} />);
    const label = screen.container.querySelector('[data-tds="label"]');
    const output = screen.container.querySelector('[data-tds="slider-output"]');
    if (!label || !output) throw new Error("No header");

    expect(getComputedStyle(output).lineHeight).toBe(
      getComputedStyle(label).lineHeight
    );
  });

  it("shows a tooltip for each thumb of a range", async () => {
    const screen = await render(
      <Slider label="Year" defaultValue={[20, 80]} showTooltip />
    );

    await userEvent.tab();
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("20");

    await userEvent.tab();
    await expect.element(screen.getByRole("tooltip")).toHaveTextContent("80");
  });

  it("renders each thumb's tooltip from a function of its index and value", async () => {
    const screen = await render(
      <Slider
        label="Year"
        defaultValue={[20, 80]}
        showTooltip={({ index, value }) =>
          `${index === 0 ? "From" : "To"} ${String(value)}`
        }
      />
    );

    await userEvent.tab();
    await expect
      .element(screen.getByRole("tooltip"))
      .toHaveTextContent("From 20");

    await userEvent.tab();
    await expect
      .element(screen.getByRole("tooltip"))
      .toHaveTextContent("To 80");
  });

  it("has no tooltip unless asked", async () => {
    const screen = await render(<Slider label="Opacity" defaultValue={30} />);

    await userEvent.tab();

    await expect.element(screen.getByRole("tooltip")).not.toBeInTheDocument();
  });

  it("hides its value when asked", async () => {
    const screen = await render(
      <Slider label="Opacity" defaultValue={30} showValue={false} />
    );

    expect(screen.container.querySelector("output")).toBeNull();
  });

  it("can't be moved while disabled", async () => {
    const screen = await render(
      <Slider label="Opacity" defaultValue={30} isDisabled />
    );

    await expect
      .element(screen.getByRole("slider", { name: "Opacity" }))
      .toBeDisabled();
  });

  // Centred labels at the ends would hang off the slider: they line up with
  // its edges instead
  it("keeps labels at the minimum and maximum inside the slider", async () => {
    const screen = await render(
      <div style={{ inlineSize: 240 }}>
        <Slider
          label="Map quality"
          minValue={1}
          maxValue={3}
          defaultValue={2}
          marks={[
            { value: 1, label: "Quality" },
            { value: 3, label: "Performance" }
          ]}
        />
      </div>
    );
    const slider = screen
      .getByRole("slider")
      .element()
      .closest("[data-tds='slider']")
      ?.getBoundingClientRect();
    const first = screen.getByText("Quality").element().getBoundingClientRect();
    const last = screen
      .getByText("Performance")
      .element()
      .getBoundingClientRect();

    expect(first.left).toBeGreaterThanOrEqual(slider?.left ?? Infinity);
    expect(last.right).toBeLessThanOrEqual(slider?.right ?? -Infinity);
  });

  const box = (
    screen: Awaited<ReturnType<typeof render>>,
    part: string
  ): DOMRect | undefined =>
    screen.container
      .querySelector(`[data-tds='slider-${part}']`)
      ?.getBoundingClientRect();

  it.each([
    ["compact", undefined, { inline: 24, block: 16 }],
    ["slim", "slim", { inline: 16, block: 16 }]
  ] as const)(
    "draws a %s thumb as in the design",
    async (_, variant, expected) => {
      const screen = await render(
        <Slider label="Opacity" defaultValue={30} variant={variant} />
      );

      expect(box(screen, "thumb")?.width).toBe(expected.inline);
      expect(box(screen, "thumb")?.height).toBe(expected.block);
    }
  );

  // However thin the bar, the track keeps a 24px target to press
  it.each(["compact", "slim"] as const)(
    "keeps a %s track 24px tall to press",
    async (variant) => {
      const screen = await render(
        <Slider label="Opacity" defaultValue={30} variant={variant} />
      );

      expect(box(screen, "track")?.height).toBe(24);
    }
  );
});

describe("SliderPrimitive", () => {
  const renderFromCentre = (value: number): ReturnType<typeof render> =>
    render(
      <SliderPrimitive
        aria-label="Exaggeration"
        value={value}
        minValue={-50}
        maxValue={50}
        step={10}
      >
        <SliderPrimitive.Track>
          <SliderPrimitive.Fill offset={0} />
          <SliderPrimitive.Ticks fillOffset={0} />
          <SliderPrimitive.Thumb />
        </SliderPrimitive.Track>
      </SliderPrimitive>
    );
  const fill = (screen: Awaited<ReturnType<typeof render>>): Element | null =>
    screen.container.querySelector("[data-tds='slider-fill']");

  it("fills the track's ends only when the fill reaches them", async () => {
    const screen = await renderFromCentre(20);

    expect(fill(screen)?.hasAttribute("data-tds-fill-start")).toBe(false);
    expect(fill(screen)?.hasAttribute("data-tds-fill-end")).toBe(false);

    await screen.rerender(
      <SliderPrimitive
        aria-label="Exaggeration"
        value={-50}
        minValue={-50}
        maxValue={50}
      >
        <SliderPrimitive.Track>
          <SliderPrimitive.Fill offset={0} />
          <SliderPrimitive.Thumb />
        </SliderPrimitive.Track>
      </SliderPrimitive>
    );

    expect(fill(screen)?.hasAttribute("data-tds-fill-start")).toBe(true);
  });

  it("lightens only the ticks between the offset and the thumb", async () => {
    const screen = await renderFromCentre(20);
    const filled = [
      ...screen.container.querySelectorAll("[data-tds='slider-tick']")
    ].map((tick) => tick.hasAttribute("data-tds-filled"));

    // -50 … 50 by 10: filled from 0 to 20
    expect(filled).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      false,
      false,
      false
    ]);
  });

  it("formats its output with a custom render", async () => {
    const screen = await render(
      <SliderPrimitive defaultValue={30}>
        <Label>Opacity</Label>
        <SliderPrimitive.Output>
          {({ state }) => `${String(state.values[0])} percent`}
        </SliderPrimitive.Output>
        <SliderPrimitive.Track>
          <SliderPrimitive.Fill />
          <SliderPrimitive.Thumb />
        </SliderPrimitive.Track>
      </SliderPrimitive>
    );

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("30 percent");
  });
});
