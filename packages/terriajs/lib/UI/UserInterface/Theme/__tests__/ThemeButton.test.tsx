import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { expectClassNames } from "../../../test/expectClassNames";
import { ThemeButton } from "../ThemeButton";

describe("ThemeButton", () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it("switches the page to the dark theme and back", async () => {
    const screen = await render(<ThemeButton />);

    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");

    await userEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    await expect
      .element(screen.getByRole("button", { name: "Dark" }))
      .toBeVisible();
  });

  it("has its base class, and keeps one it's given", async () => {
    await expectClassNames(
      (className) => <ThemeButton className={className} />,
      "tjs-theme-button"
    );
  });
});
