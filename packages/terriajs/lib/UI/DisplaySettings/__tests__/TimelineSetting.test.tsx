import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import { TimelineSetting } from "../TimelineSetting";

describe("TimelineSetting", () => {
  it("always shows the timeline, if asked, and stops again", async () => {
    const { terria, screen } = await renderWithTerria(<TimelineSetting />);
    const alwaysShow = screen.getByRole("checkbox", { name: "Always show" });

    // The checkbox's label is what's clicked: its input is hidden, drawn over
    await userEvent.click(screen.getByText("Always show"));
    await expect.element(alwaysShow).toBeChecked();
    expect(terria.timelineStack.alwaysShowingTimeline).toBe(true);

    await userEvent.click(screen.getByText("Always show"));
    await expect.element(alwaysShow).not.toBeChecked();
    expect(terria.timelineStack.alwaysShowingTimeline).toBe(false);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <TimelineSetting className={className} />
        </ViewStateProvider>
      ),
      "tjs-timeline-setting"
    );
  });
});
