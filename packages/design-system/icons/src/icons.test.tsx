import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { MapIcon } from "./icons";

describe("a generated icon", () => {
  it("draws the icon at 24px", async () => {
    const screen = await render(<MapIcon data-testid="icon" />);

    const svg = screen.getByTestId("icon").element();
    expect(svg.getAttribute("width")).toBe("24");
    expect(svg.getAttribute("height")).toBe("24");
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.querySelector("path")).not.toBeNull();
  });

  it("is drawn in the colour of the text around it", async () => {
    const screen = await render(
      <span style={{ color: "rgb(255, 0, 0)" }}>
        <MapIcon data-testid="icon" />
      </span>
    );

    const path = screen.getByTestId("icon").element().querySelector("path");
    expect(path && getComputedStyle(path).fill).toBe("rgb(255, 0, 0)");
  });

  it("is marked as an icon, for the design system's CSS to size it", async () => {
    const screen = await render(<MapIcon data-testid="icon" />);

    const svg = screen.getByTestId("icon").element() as SVGSVGElement;
    expect(svg.getAttribute("data-tds")).toBe("icon");
    // Sized by the component it's in, or the page's default
    expect(svg.style.getPropertyValue("--terria-ds-icon-size")).toBe("");
  });

  it("takes one of the design system's icon sizes", async () => {
    const screen = await render(<MapIcon size="sm" data-testid="icon" />);

    const svg = screen.getByTestId("icon").element() as SVGSVGElement;
    expect(svg.style.getPropertyValue("--terria-ds-icon-size")).toBe(
      "var(--terria-ds-dimensions-icon-size-sm)"
    );
  });

  it("keeps a style it's given, with its size", async () => {
    const screen = await render(
      <MapIcon size="xs" style={{ opacity: 0.5 }} data-testid="icon" />
    );

    const svg = screen.getByTestId("icon").element() as SVGSVGElement;
    expect(svg.style.opacity).toBe("0.5");
    expect(svg.style.getPropertyValue("--terria-ds-icon-size")).toBe(
      "var(--terria-ds-dimensions-icon-size-xs)"
    );
  });

  it("is hidden from assistive technology unless it's labelled", async () => {
    const screen = await render(<MapIcon data-testid="icon" />);

    await expect
      .element(screen.getByTestId("icon"))
      .toHaveAttribute("aria-hidden", "true");
  });

  it("is an image named by its label when it's labelled", async () => {
    const screen = await render(<MapIcon aria-label="Map" />);

    await expect
      .element(screen.getByRole("img", { name: "Map" }))
      .toBeVisible();
  });

  it("passes props and its ref through to the svg", async () => {
    const ref = createRef<SVGSVGElement>();
    const screen = await render(
      <MapIcon ref={ref} className="layer-icon" data-testid="icon" />
    );

    expect(screen.getByTestId("icon").element()).toHaveClass("layer-icon");
    expect(ref.current).toBe(screen.getByTestId("icon").element());
  });

  it("has the icon's name, for React DevTools", () => {
    expect(MapIcon.displayName).toBe("MapIcon");
  });
});
