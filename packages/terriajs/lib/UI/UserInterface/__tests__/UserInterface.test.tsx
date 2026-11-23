import L from "leaflet";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { addDatasets } from "../../test/datasets";
import { TILES } from "../../test/tiles";
import { UISlotsProvider } from "../Slots";
import { createTerria, waitForMap } from "../../test/terria";
import type { MenuBarProps } from "../MenuBar/MenuBar";
import { UserInterface } from "../UserInterface";

// The colour at the middle of an element, as the screen shows it
const centrePixel = async (element: Element): Promise<Uint8ClampedArray> => {
  // Not saved, a screenshot comes back as the image's base64
  const base64 = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context?.drawImage(image, 0, 0);
  return (
    context?.getImageData(image.width >> 1, image.height >> 1, 1, 1).data ??
    new Uint8ClampedArray(4)
  );
};

describe("UserInterface", () => {
  it("shows the map, in the shell's map region", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    const map = screen.getByRole("main");
    await expect.element(map).toBeInTheDocument();
    expect(terria.mainViewer.attached).toBe(true);
    expect(map.element().contains(terria.mainViewer.mapContainer as Node)).toBe(
      true
    );

    await screen.unmount();
    expect(terria.mainViewer.attached).toBe(false);
  });

  it("lays out the 2D map's layers on top of each other", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    // Without Leaflet's stylesheet its panes stack down the page instead
    await waitForMap(terria);
    const pane = screen.container.querySelector(".leaflet-map-pane");
    expect(pane && getComputedStyle(pane).position).toBe("absolute");
  });

  it("draws lines and shapes on the 2D map at the map's size", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    await waitForMap(terria);

    // Leaflet draws vectors, such as a measured line, on a canvas
    terria.leaflet?.map.addLayer(
      L.polyline([
        [-35, 149],
        [-34, 150]
      ])
    );
    const canvas = screen.container.querySelector(
      ".leaflet-overlay-pane canvas"
    );
    expect(canvas?.getBoundingClientRect().width).toBeGreaterThan(0);
  });

  it("keeps the 3D globe the map's size", async () => {
    const { terria, viewState } = createTerria("3d");
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    await waitForMap(terria);

    // The globe sizes its canvas to the map every frame: let frames go by
    await new Promise((resolve) => setTimeout(resolve, 500));
    const map = screen.getByRole("main").element().getBoundingClientRect();
    const canvas = screen.container.querySelector(".cesium-widget canvas");
    expect(canvas?.getBoundingClientRect().height).toBe(map.height);
  });

  it("draws the 3D globe in the middle of the map", async () => {
    const { terria, viewState } = createTerria("3d");
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    await waitForMap(terria);

    // With no base map, the globe is its plain blue; the page around a
    // misplaced canvas would be white, and an undrawn one black
    const map = screen.getByRole("main");
    // Its first tiles are built in Cesium's workers, slowly on a machine
    // without a GPU, such as CI's
    await expect
      .poll(() => terria.cesium?.scene.globe.tilesLoaded, { timeout: 30_000 })
      .toBe(true);
    const [red, , blue] = await centrePixel(map.element());
    expect(blue - red).toBeGreaterThan(100);
  }, 40_000);

  it("draws a dataset's tiles on the map, from its server", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    await waitForMap(terria);
    await addDatasets(terria, ["Rainfall"]);

    // The test tile server's blank tile, a pixel in size
    await expect
      .poll(() =>
        [...screen.container.querySelectorAll("img")].some(
          (tile) =>
            tile.src.startsWith(TILES) &&
            tile.complete &&
            tile.naturalWidth === 1
        )
      )
      .toBe(true);
  });

  it("places the menu bar at the top right, above the map navigation", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    const map = screen.getByRole("main").element().getBoundingClientRect();
    const menuBar = screen
      .getByRole("navigation")
      .element()
      .getBoundingClientRect();
    expect([map.right - menuBar.right, menuBar.top]).toEqual([16, 16]);
    const zoomIn = screen
      .getByRole("button", { name: "Zoom in" })
      .element()
      .getBoundingClientRect();
    expect(zoomIn.top).toBeGreaterThan(menuBar.bottom);
  });

  it("keeps the map's controls over the 2D map", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    await expect.element(zoomIn).toBeVisible();
    await waitForMap(terria);
    // What's on top at the button's centre is the button, not the map
    const { x, y, width, height } = zoomIn.element().getBoundingClientRect();
    expect(
      zoomIn
        .element()
        .contains(document.elementFromPoint(x + width / 2, y + height / 2))
    ).toBe(true);
  });

  it("leaves the map under the space between its controls", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    const zoomOut = screen.getByRole("button", { name: "Zoom out" });
    await expect.element(zoomOut).toBeVisible();
    await waitForMap(terria);

    // In the gap under the zoom buttons, above the next control
    const { x, width, bottom } = zoomOut.element().getBoundingClientRect();
    expect(
      screen
        .getByRole("main")
        .element()
        .contains(document.elementFromPoint(x + width / 2, bottom + 4))
    ).toBe(true);
  });

  it("leaves the map under the space beside its controls, under the menu bar", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    await expect.element(zoomIn).toBeVisible();
    await waitForMap(terria);

    // Left of the zoom buttons, under the wider menu bar: no control there
    const { x, y, height } = zoomIn.element().getBoundingClientRect();
    expect(
      screen
        .getByRole("main")
        .element()
        .contains(document.elementFromPoint(x - 8, y + height / 2))
    ).toBe(true);
  });

  it("has the map's branding, location search and data buttons in its side panel", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    const sidePanel = screen.getByRole("complementary");
    await expect
      .element(
        sidePanel.getByRole("combobox", { name: "Search for locations" })
      )
      .toBeVisible();
    await expect
      .element(sidePanel.getByRole("button", { name: "Explore data" }))
      .toBeVisible();
    await expect
      .element(sidePanel.getByRole("button", { name: "Upload data" }))
      .toBeVisible();
    expect(sidePanel.element().querySelector("img")).not.toBeNull();
  });

  it("shows the app's version on Terria's logo", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} version="8.1.0" />
    );

    await expect
      .element(screen.getByRole("complementary").getByTitle("Version: 8.1.0"))
      .toBeInTheDocument();
  });

  it("scrolls only the datasets, keeping search and adding data in view", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );
    await addDatasets(
      terria,
      Array.from({ length: 12 }, (_, i) => `Dataset ${i + 1}`)
    );

    const panel = screen.getByRole("complementary").element();
    const datasets = screen.getByRole("grid", { name: "Datasets (12)" });
    await expect.element(datasets).toBeInTheDocument();
    // The side panel itself doesn't scroll
    expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight);
    // The datasets do, under their heading
    const scroller = datasets.element().parentElement!;
    expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
    await expect
      .element(screen.getByRole("combobox", { name: "Search for locations" }))
      .toBeInViewport();
    await expect
      .element(screen.getByRole("heading", { name: "Datasets (12)" }))
      .toBeInViewport();
  });

  it("shows an app's own side panel in place of its default", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UISlotsProvider slots={{ SidePanel: () => <p>Our catalogue</p> }}>
        <UserInterface terria={terria} viewState={viewState} />
      </UISlotsProvider>
    );

    await expect
      .element(screen.getByRole("complementary").getByText("Our catalogue"))
      .toBeVisible();
  });

  it("shows the app's own menu items in the menu bar", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface
        terria={terria}
        viewState={viewState}
        menuItems={<a href="#about">About</a>}
      />
    );

    await expect
      .element(
        screen.getByRole("navigation").getByRole("link", { name: "About" })
      )
      .toBeVisible();
  });

  it("gives the app's menu items to its own menu bar, in place of the default", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UISlotsProvider
        slots={{
          MenuBar: ({ children }: MenuBarProps) => (
            <header>
              <span>Our bar</span>
              {children}
            </header>
          )
        }}
      >
        <UserInterface
          terria={terria}
          viewState={viewState}
          menuItems={<a href="#about">About</a>}
        />
      </UISlotsProvider>
    );

    await expect.element(screen.getByText("Our bar")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "About" }))
      .toBeVisible();
    expect(screen.getByRole("navigation").query()).toBeNull();
  });

  it("is styled by the design system", async () => {
    const { terria, viewState } = createTerria();
    await render(<UserInterface terria={terria} viewState={viewState} />);

    // Its tokens are defined on the root
    expect(
      getComputedStyle(document.documentElement)
        .getPropertyValue("--terria-ds-text-foreground")
        .trim()
    ).not.toBe("");
  });

  it("shows the map's loading progress along its top edge, over the map", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <UserInterface terria={terria} viewState={viewState} />
    );

    terria.tileLoadProgressEvent.raiseEvent(1, 2);

    const bar = screen.getByRole("progressbar", { name: "Loading map data" });
    await expect.element(bar).toBeVisible();
    const map = screen.getByRole("main").element().getBoundingClientRect();
    const { top, left, width, height } = bar.element().getBoundingClientRect();
    expect([top, left, width]).toEqual([map.top, map.left, map.width]);
    expect(
      document
        .elementFromPoint(left + width / 2, top + height / 2)
        ?.closest('[role="progressbar"]')
    ).toBe(bar.element());
  });
});
