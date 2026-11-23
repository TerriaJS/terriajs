import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { expectClassNames } from "../../../test/expectClassNames";
import { SidePanelFrame } from "../SidePanelFrame";

describe("SidePanelFrame", () => {
  it("has its base class, and keeps one it's given", async () => {
    await expectClassNames(
      (className) => <SidePanelFrame className={className} />,
      "tjs-side-panel-frame"
    );
  });

  it("shows the contents it's given", async () => {
    const screen = await render(
      <SidePanelFrame>
        <p>Our catalogue</p>
      </SidePanelFrame>
    );

    await expect.element(screen.getByText("Our catalogue")).toBeVisible();
  });
});
