import { describe, it } from "vitest";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../../test/expectClassNames";
import { createTerria } from "../../../test/terria";
import { SidePanel } from "../SidePanel";

describe("SidePanel", () => {
  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <SidePanel className={className} />
        </ViewStateProvider>
      ),
      "tjs-side-panel"
    );
  });
});
