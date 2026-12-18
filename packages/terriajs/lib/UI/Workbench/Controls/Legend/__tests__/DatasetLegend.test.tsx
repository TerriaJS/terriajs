import { runInAction } from "mobx";
import { http, HttpResponse } from "msw";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import type { JsonObject } from "../../../../../Core/Json";
import CommonStrata from "../../../../../Models/Definition/CommonStrata";
import createStratumInstance from "../../../../../Models/Definition/createStratumInstance";
import updateModelFromJson from "../../../../../Models/Definition/updateModelFromJson";
import type Terria from "../../../../../Models/Terria";
import LegendTraits, {
  LegendItemTraits
} from "../../../../../Traits/TraitsClasses/LegendTraits";
import { addDatasets } from "../../../../test/datasets";
import { network } from "../../../../test/network";
import { renderWithTerria } from "../../../../test/renderWithTerria";
import { createTerria } from "../../../../test/terria";
import { Workbench } from "../../../Workbench";
import { workbenchDatasets } from "../../../workbench.model";
import { datasetLegends } from "../datasetLegend.model";

// An SVG 40 by 20 pixels, standing in for a legend image a server draws
const LEGEND_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>'
  );

const addDatasetWithLegends = async (terria: Terria, legends: JsonObject[]) => {
  const [streets] = await addDatasets(terria, ["Streets"]);
  runInAction(() =>
    updateModelFromJson(streets, CommonStrata.user, { legends })
  );
  return streets;
};

// The legends' image server, which none loads from: what's tested is where
// the images go. It answers for the whole file, through each test's reset, as
// an image can still be requested once its test has ended
let initialHandlers: ReturnType<typeof network.listHandlers>;
beforeAll(() => {
  initialHandlers = network.listHandlers();
  network.resetHandlers(
    ...initialHandlers,
    http.get("https://legends.invalid/*", () => HttpResponse.error())
  );
});
afterAll(() => {
  network.resetHandlers(...initialHandlers);
});

describe("A dataset's legend", () => {
  it("shows its legend image under its title, opening it in a new tab", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      { title: "Road types", url: "https://legends.invalid/roads.png" }
    ]);

    const image = screen.getByRole("img", { name: "Legend for Streets" });
    await expect
      .element(image)
      .toHaveAttribute("src", "https://legends.invalid/roads.png");
    await expect.element(screen.getByText("Road types")).toBeVisible();
    const link = screen.getByRole("link", { name: "Legend for Streets" });
    await expect
      .element(link)
      .toHaveAttribute("href", "https://legends.invalid/roads.png");
    await expect.element(link).toHaveAttribute("target", "_blank");
  });

  it("shows a legend image written into its URL, without linking to it", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [{ url: LEGEND_IMAGE }]);

    await expect
      .element(screen.getByRole("img", { name: "Legend for Streets" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Legend for Streets" }))
      .not.toBeInTheDocument();
  });

  it("leaves out a legend whose URL isn't the web's or an image's", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      // eslint-disable-next-line no-script-url -- what a share link could set, to be left out
      { title: "Scripted", url: "javascript:alert('legend')" }
    ]);
    await expect
      .element(screen.getByRole("button", { name: "Zoom to" }))
      .toBeVisible();

    await expect.element(screen.getByText("Scripted")).not.toBeInTheDocument();
    await expect
      .element(
        screen.getByRole("link", { name: "Open legend in a separate tab" })
      )
      .not.toBeInTheDocument();
  });

  it("scales its legend image as the legend says", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      { url: LEGEND_IMAGE, imageScaling: 0.5 }
    ]);

    const image = screen.getByRole("img", { name: "Legend for Streets" });
    await expect
      .poll(() => image.element().getBoundingClientRect().width)
      .toBe(20);
  });

  it("links to a legend that isn't an image, to open on its own", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      { url: "https://legends.invalid/streets.pdf" }
    ]);

    const link = screen.getByRole("link", {
      name: "Open legend in a separate tab"
    });
    await expect
      .element(link)
      .toHaveAttribute("href", "https://legends.invalid/streets.pdf");
    await expect.element(link).toHaveAttribute("target", "_blank");
  });

  it("links to a legend whose URL only mentions an image type past its file", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      { url: "https://legends.invalid/tool.exe?x=.png" }
    ]);

    await expect
      .element(
        screen.getByRole("link", { name: "Open legend in a separate tab" })
      )
      .toBeVisible();
    expect(
      screen.getByRole("img", { name: "Legend for Streets" }).query()
    ).toBeNull();
  });

  it("leaves out a legend whose URL can't be read, keeping the others", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      // No host: a catalogue's slip, which no URL can be made of
      { title: "Broken", url: "http://" },
      { title: "Road types", url: "https://legends.invalid/roads.png" }
    ]);

    await expect.element(screen.getByText("Road types")).toBeVisible();
    await expect.element(screen.getByText("Broken")).not.toBeInTheDocument();
  });

  it("shows a map server's legend as an image, from the format it asks for", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasetWithLegends(terria, [
      {
        url: "https://legends.invalid/wms?request=GetLegendGraphic&format=image/png"
      }
    ]);

    await expect
      .element(screen.getByRole("img", { name: "Legend for Streets" }))
      .toBeInTheDocument();
  });

  it("is left out where the dataset hides it", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    const streets = await addDatasetWithLegends(terria, [
      { url: LEGEND_IMAGE }
    ]);
    await expect
      .element(screen.getByRole("img", { name: "Legend for Streets" }))
      .toBeVisible();

    runInAction(() =>
      streets.setTrait(CommonStrata.user, "hideLegendInWorkbench", true)
    );

    await expect
      .element(screen.getByRole("img", { name: "Legend for Streets" }))
      .not.toBeInTheDocument();
  });

  describe("generated from its items", () => {
    const items = () =>
      screen().getByRole("list", { name: "Rainfall" }).getByRole("listitem");
    let screen: () => Awaited<ReturnType<typeof renderWithTerria>>["screen"];

    const renderLegend = async (legendItems: JsonObject[]) => {
      const rendered = await renderWithTerria(<Workbench />);
      await addDatasetWithLegends(rendered.terria, [
        { title: "Rainfall", items: legendItems }
      ]);
      screen = () => rendered.screen;
      await expect
        .element(rendered.screen.getByRole("list", { name: "Rainfall" }))
        .toBeVisible();
      return rendered;
    };

    it("lists each item's colour beside its title", async () => {
      await renderLegend([
        { title: "Low", color: "rgb(0, 0, 255)" },
        { title: "High", color: "rgb(255, 0, 0)" }
      ]);

      const rows = items().elements();
      expect(rows.map((row) => row.textContent)).toEqual(["Low", "High"]);
      const swatch = rows[0].querySelector(".tjs-generated-legend__swatch")!;
      expect(getComputedStyle(swatch).backgroundColor).toBe("rgb(0, 0, 255)");
    });

    it("outlines an item's colour as it says", async () => {
      await renderLegend([
        {
          title: "Parks",
          color: "rgb(0, 128, 0)",
          outlineColor: "rgb(0, 0, 0)",
          outlineWidth: 2
        }
      ]);

      const swatch = items()
        .element()
        .querySelector(".tjs-generated-legend__swatch")!;
      const style = getComputedStyle(swatch);
      expect(style.borderTopWidth).toBe("2px");
      expect(style.borderTopColor).toBe("rgb(0, 0, 0)");
    });

    it("shows titles above and below an item's own", async () => {
      await renderLegend([
        { titleAbove: "More than", title: "100 mm", titleBelow: "a year" }
      ]);

      expect(items().element().textContent).toBe("More than100 mma year");
    });

    it("draws an item's image or marker in place of its colour", async () => {
      await renderLegend([
        { title: "Station", imageUrl: "https://legends.invalid/station.png" },
        { title: "Gauge", marker: "circle", color: "rgb(255, 0, 0)" }
      ]);

      const [station, gauge] = items()
        .elements()
        .map((row) => row.querySelector("img"));
      expect(station?.getAttribute("src")).toBe(
        "https://legends.invalid/station.png"
      );
      expect(gauge?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    });

    it("keeps an item's colour where its image's URL can't be read", async () => {
      await renderLegend([
        { title: "Station", imageUrl: "http://", color: "rgb(0, 0, 255)" }
      ]);

      expect(items().element().querySelector("img")).toBeNull();
    });

    it("shortens many titles, still saying them all", async () => {
      const rendered = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(rendered.terria, ["Streets"]);
      screen = () => rendered.screen;
      // Set as a table's styles generate them: JSON can't set many titles
      runInAction(() =>
        streets.setTrait(CommonStrata.user, "legends", [
          createStratumInstance(LegendTraits, {
            title: "Rainfall",
            items: [
              createStratumInstance(LegendItemTraits, {
                multipleTitles: ["Oak", "Elm", "Ash", "Pine"],
                maxMultipleTitlesShowed: 2,
                color: "rgb(0, 128, 0)"
              })
            ]
          })
        ])
      );

      // The first two show; a screen reader hears them all, not the
      // shortened ones
      const shortened = screen().getByRole("button", {
        name: "Oak, Elm, Ash, Pine"
      });
      await expect.element(shortened).toHaveTextContent("Oak, Elm…");

      // Hovered, they all show. Hover opens a tooltip only once the last
      // interaction was a pointer, and earlier tests leave it on the keyboard
      await userEvent.click(document.body);
      await userEvent.hover(shortened);
      await expect
        .element(screen().getByRole("tooltip"), { timeout: 4000 })
        .toHaveTextContent("Oak, Elm, Ash, Pine");
    });

    it("draws each item's colour a line of its title high, on its first line", async () => {
      // As wide as the side panel, where a long name takes two lines
      const rendered = await renderWithTerria(
        <div style={{ inlineSize: 328 }}>
          <Workbench />
        </div>
      );
      await addDatasetWithLegends(rendered.terria, [
        {
          title: "Rainfall",
          items: [
            { title: "Low", color: "rgb(0, 0, 255)" },
            {
              title:
                "Quaternary alluvium, colluvium and other unconsolidated sediments",
              color: "rgb(255, 0, 0)"
            }
          ]
        }
      ]);
      screen = () => rendered.screen;
      await expect.element(items().first()).toBeVisible();

      const [low, long] = items().elements();
      const swatchOf = (row: Element) =>
        row
          .querySelector(".tjs-generated-legend__swatch")!
          .getBoundingClientRect();
      const lineHeight = parseFloat(
        getComputedStyle(low.querySelector(".tjs-generated-legend__titles")!)
          .lineHeight
      );
      expect(lineHeight).toBe(24);
      expect(swatchOf(low).width).toBe(lineHeight);
      expect(swatchOf(low).height).toBe(lineHeight);
      // Beside a title on two lines, it sits on the first
      const titles = long
        .querySelector(".tjs-generated-legend__titles")!
        .getBoundingClientRect();
      expect(titles.height).toBeGreaterThan(lineHeight * 1.5);
      expect(swatchOf(long).top).toBe(titles.top);
    });

    it("leaves room above an item that asks for it", async () => {
      await renderLegend([
        { title: "Low", color: "rgb(0, 0, 255)" },
        { title: "Unknown", color: "rgb(128, 128, 128)", addSpacingAbove: true }
      ]);

      const [low, unknown] = items().elements();
      const gap =
        unknown.getBoundingClientRect().top -
        low.getBoundingClientRect().bottom;
      expect(gap).toBeGreaterThan(8);
    });
  });
});

describe("A dataset's legend background", () => {
  const legendsOf = async (json: JsonObject) => {
    const { terria } = createTerria();
    const [streets] = await addDatasets(terria, ["Streets"]);
    runInAction(() => updateModelFromJson(streets, CommonStrata.user, json));

    return datasetLegends(workbenchDatasets(terria)[0]);
  };

  it("is the dataset's own, behind each legend that has none", async () => {
    const legends = await legendsOf({
      legendBackgroundColor: "#fff",
      legends: [
        { url: LEGEND_IMAGE },
        { items: [{ title: "Roads", color: "#f00" }] }
      ]
    });

    expect(legends).toMatchObject([
      { kind: "image", backgroundColor: "#fff" },
      { kind: "generated", backgroundColor: "#fff" }
    ]);
  });

  it("is a legend's own, where it has one", async () => {
    const legends = await legendsOf({
      legendBackgroundColor: "#fff",
      legends: [{ url: LEGEND_IMAGE, backgroundColor: "#000" }]
    });

    expect(legends).toMatchObject([{ backgroundColor: "#000" }]);
  });
});
