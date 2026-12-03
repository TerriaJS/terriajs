// cdp() is typed by the Playwright provider the tests run in
/// <reference types="@vitest/browser-playwright" />
import { describe, expect, it, onTestFinished } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ProgressBar } from "../../primitives/ProgressBar";
import { ProgressCircle } from "../../primitives/ProgressCircle";
import { Skeleton } from "../../primitives/Skeleton";
import { Spinner } from "../../primitives/Spinner";

const reducingMotion = async (): Promise<void> => {
  const session = cdp();
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }]
  });
  onTestFinished(async () => {
    await session.send("Emulation.setEmulatedMedia", { features: [] });
  });
};

const loops = (element: Element | null): boolean =>
  (element?.getAnimations() ?? []).some(
    (animation) =>
      animation.playState === "running" &&
      animation.effect?.getComputedTiming().iterations === Infinity
  );

describe("prefers-reduced-motion: reduce", () => {
  it("keeps a spinner spinning, so it still reads as loading", async () => {
    await reducingMotion();
    const screen = await render(<Spinner aria-label="Loading" />);

    await expect
      .poll(() => loops(screen.getByRole("progressbar").element()))
      .toBe(true);
  });

  it("keeps an indeterminate progress circle turning", async () => {
    await reducingMotion();
    const screen = await render(
      <ProgressCircle aria-label="Loading" isIndeterminate>
        <ProgressCircle.Track>
          <ProgressCircle.TrackCircle />
          <ProgressCircle.FillCircle />
        </ProgressCircle.Track>
      </ProgressCircle>
    );

    await expect
      .poll(() =>
        loops(
          screen.container.querySelector('[data-tds="progress-circle-track"]')
        )
      )
      .toBe(true);
  });

  it("keeps an indeterminate progress bar sliding", async () => {
    await reducingMotion();
    const screen = await render(
      <ProgressBar aria-label="Loading" isIndeterminate>
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
    );

    await expect
      .poll(() =>
        loops(screen.container.querySelector('[data-tds="progress-bar-fill"]'))
      )
      .toBe(true);
  });

  it.each(["pulse", "shimmer"] as const)(
    "keeps a %s skeleton still",
    async (animation) => {
      await reducingMotion();
      const screen = await render(
        <Skeleton animationType={animation} data-testid="skeleton" />
      );
      const skeleton = screen.getByTestId("skeleton").element();

      await expect
        .poll(() =>
          skeleton.getAnimations({ subtree: true }).map((a) => a.playState)
        )
        .toEqual([]);
    }
  );

  it("still stops the page's own looping animations", async () => {
    await reducingMotion();
    const screen = await render(
      <>
        <style>
          {`@keyframes page-pulse { to { opacity: 0.5; } }
          [data-testid="pulse"] { animation: page-pulse 1s infinite; }`}
        </style>
        <div data-testid="pulse" />
      </>
    );

    await expect
      .poll(() => loops(screen.getByTestId("pulse").element()))
      .toBe(false);
  });
});
