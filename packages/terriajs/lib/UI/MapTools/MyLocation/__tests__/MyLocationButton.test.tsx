import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderOnMap } from "../../../test/renderOnMap";
import { createTerria } from "../../../test/terria";
import { MyLocationButton } from "../MyLocationButton";

describe("MyLocationButton", () => {
  // Finding, centring on and marking the user is UserLocation's, tested there
  it("asks the browser where the user is, and says why it couldn't tell", async () => {
    const { terria, screen } = await renderOnMap(<MyLocationButton />);

    await userEvent.click(
      screen.getByRole("button", {
        name: "Centre map at your current location"
      })
    );

    // The tests' browser hasn't the user's permission, so it refuses
    await expect
      .poll(() => {
        const title = terria.notificationState.currentNotification?.title;
        return typeof title === "function" ? title() : title;
      })
      .toBe("Error getting location");
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <MyLocationButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-my-location-button"
    );
  });
});
