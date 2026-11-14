import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { renderOnMap } from "../../../test/renderOnMap";
import { createTerria } from "../../../test/terria";
import {
  isSplit,
  isSplitterShown,
  moveSplitter,
  splitterBounds,
  startMovingSplitter,
  stopMovingSplitter
} from "../splitter.model";

const bounds = { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 };

describe("splitter model", () => {
  describe("isSplitterShown", () => {
    it("is false until there's a map to split", () => {
      const { terria } = createTerria();
      expect(isSplitterShown(terria)).toBe(false);
    });

    it("is true on the map, unless its config hides the compare toggle", async () => {
      const { terria } = await renderOnMap(<div />);
      expect(isSplitterShown(terria)).toBe(true);

      runInAction(() => terria.elements.set("split-tool", { visible: false }));
      expect(isSplitterShown(terria)).toBe(false);
    });
  });

  describe("isSplit", () => {
    it("is true only once the map is split", async () => {
      const { terria } = await renderOnMap(<div />);
      expect(isSplit(terria)).toBe(false);

      runInAction(() => {
        terria.showSplitter = true;
      });
      expect(isSplit(terria)).toBe(true);
    });

    it("is false without a map to split, whatever's asked", () => {
      const { terria } = createTerria();
      runInAction(() => {
        terria.showSplitter = true;
      });
      expect(isSplit(terria)).toBe(false);
    });
  });

  describe("splitterBounds", () => {
    it("gives the track's area as fractions of the map's", () => {
      const map = new DOMRect(100, 50, 800, 400);
      const track = new DOMRect(140, 90, 720, 320);

      expect(splitterBounds(map, track)).toEqual({
        left: 0.05,
        right: 0.95,
        top: 0.1,
        bottom: 0.9
      });
    });
  });

  describe("moveSplitter", () => {
    it("moves the line across and its handle along it", () => {
      const { terria } = createTerria();
      runInAction(() => {
        terria.splitPosition = 0.5;
        terria.splitPositionVertical = 0.5;
      });

      moveSplitter(terria, { x: 0.1, y: -0.2 }, bounds);

      expect(terria.splitPosition).toBeCloseTo(0.6);
      expect(terria.splitPositionVertical).toBeCloseTo(0.3);
    });

    it("keeps each inside its bounds", () => {
      const { terria } = createTerria();
      runInAction(() => {
        terria.splitPosition = 0.5;
        terria.splitPositionVertical = 0.5;
      });

      moveSplitter(terria, { x: 1, y: 1 }, bounds);
      expect([terria.splitPosition, terria.splitPositionVertical]).toEqual([
        0.9, 0.8
      ]);

      moveSplitter(terria, { x: -1, y: -1 }, bounds);
      expect([terria.splitPosition, terria.splitPositionVertical]).toEqual([
        0.1, 0.2
      ]);
    });
  });

  describe("startMovingSplitter and stopMovingSplitter", () => {
    it("hold the map still while the splitter's dragged", async () => {
      const { terria } = await renderOnMap(<div />);
      const dragging = terria.leaflet?.map.dragging;

      startMovingSplitter(terria);
      expect(dragging?.enabled()).toBe(false);

      stopMovingSplitter(terria);
      await expect.poll(() => dragging?.enabled()).toBe(true);
    });
  });
});
