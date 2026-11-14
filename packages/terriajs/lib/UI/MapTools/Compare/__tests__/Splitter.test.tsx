import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { renderOnMap } from "../../../test/renderOnMap";
import { Splitter } from "../Splitter";

const renderMap = () => renderOnMap(<Splitter />);

describe("Splitter", () => {
  it("shows only while the map is split", async () => {
    const { terria, screen } = await renderMap();
    const splitter = screen.getByRole("separator");
    await expect.element(splitter).not.toBeInTheDocument();

    runInAction(() => {
      terria.showSplitter = true;
    });
    await expect.element(splitter).toBeVisible();
  });

  it("moves the split as it's dragged", async () => {
    const { terria, screen } = await renderMap();
    runInAction(() => {
      terria.showSplitter = true;
    });

    const handle = screen.getByRole("separator");
    await expect.element(handle).toBeVisible();
    // Leaflet's map takes focus first on Tab, so go to the handle directly
    (handle.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(terria.splitPosition).toBeGreaterThan(0.5);
  });

  it("keeps clear of the map's edges", async () => {
    const { terria, screen } = await renderMap();
    runInAction(() => {
      terria.showSplitter = true;
      terria.splitPosition = 0.99;
    });

    const handle = screen.getByRole("separator");
    await expect.element(handle).toBeVisible();
    // Leaflet's map takes focus first on Tab, so go to the handle directly
    (handle.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(terria.splitPosition).toBeGreaterThan(0.5);
    expect(terria.splitPosition).toBeLessThan(0.9);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { terria, screen } = await renderOnMap(
      <Splitter className="map-own" />
    );
    runInAction(() => {
      terria.showSplitter = true;
    });

    const handle = screen.getByRole("separator");
    await expect.element(handle).toBeVisible();
    const classes = [...(handle.element().parentElement?.classList ?? [])];
    expect(classes).toContain("tjs-splitter");
    expect(classes.at(-1)).toBe("map-own");
  });
});
