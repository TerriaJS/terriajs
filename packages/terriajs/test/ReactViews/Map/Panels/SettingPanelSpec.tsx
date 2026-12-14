import { fireEvent, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import Cesium from "../../../../lib/Models/Cesium";
import Terria from "../../../../lib/Models/Terria";
import ViewerMode from "../../../../lib/Models/ViewerMode";
import ViewState from "../../../../lib/ReactViewModels/ViewState";
import SettingPanel from "../../../../lib/ReactViews/Map/Panels/SettingPanel";
import { renderWithContexts } from "../../withContext";

describe("SettingPanel", function () {
  let terria: Terria;
  let viewState: ViewState;

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    viewState = new ViewState({ terria });
    runInAction(() => {
      viewState.settingsPanelIsVisible = true;
    });
    const cesium = Object.assign(Object.create(Cesium.prototype), {
      scene: { globe: {} },
      notifyRepaintRequired: () => {}
    });
    spyOnProperty(terria, "currentViewer", "get").and.returnValue(cesium);
    spyOnProperty(terria, "cesium", "get").and.returnValue(cesium);
  });

  function showUndergroundCheckbox() {
    return screen.queryByLabelText<HTMLInputElement>(
      "settingPanel.terrain.showUnderground"
    );
  }

  describe("show underground features", function () {
    it("hides underground features by default", function () {
      expect(terria.depthTestAgainstTerrainEnabled).toBe(true);
      renderWithContexts(<SettingPanel />, viewState);

      expect(showUndergroundCheckbox()?.checked).toBe(false);
      expect(
        screen.getByText("settingPanel.terrain.showUnderground")
      ).toBeVisible();
      expect(
        screen.getByText("settingPanel.terrain.showUndergroundHelp")
      ).toBeVisible();
    });

    it("shows underground features when ticked and hides them when unticked", function () {
      renderWithContexts(<SettingPanel />, viewState);

      fireEvent.click(showUndergroundCheckbox()!);
      expect(terria.depthTestAgainstTerrainEnabled).toBe(false);
      expect(showUndergroundCheckbox()?.checked).toBe(true);

      fireEvent.click(showUndergroundCheckbox()!);
      expect(terria.depthTestAgainstTerrainEnabled).toBe(true);
      expect(showUndergroundCheckbox()?.checked).toBe(false);
    });

    it("sits directly under Map View, before the terrain side buttons", function () {
      renderWithContexts(<SettingPanel />, viewState);

      const checkbox = showUndergroundCheckbox()!;
      const following = Node.DOCUMENT_POSITION_FOLLOWING;
      expect(
        screen
          .getByText("settingPanel.mapView")
          .compareDocumentPosition(checkbox) & following
      ).toBeTruthy();
      expect(
        checkbox.compareDocumentPosition(
          screen.getByText("settingPanel.terrain.sideLabel")
        ) & following
      ).toBeTruthy();
    });

    it("is hidden in 3D Smooth", function () {
      runInAction(() => {
        terria.mainViewer.viewerOptions = { useTerrain: false };
      });
      renderWithContexts(<SettingPanel />, viewState);
      expect(showUndergroundCheckbox()).toBeNull();
    });

    it("is hidden in 2D", function () {
      runInAction(() => {
        terria.mainViewer.viewerMode = ViewerMode.Leaflet;
      });
      renderWithContexts(<SettingPanel />, viewState);
      expect(showUndergroundCheckbox()).toBeNull();
    });
  });

  describe("ground transparency", function () {
    it("sits under Show underground features, before the basemap choices", function () {
      renderWithContexts(<SettingPanel />, viewState);

      const label = screen.getByText("settingPanel.groundTransparency");
      const following = Node.DOCUMENT_POSITION_FOLLOWING;
      expect(
        showUndergroundCheckbox()!.compareDocumentPosition(label) & following
      ).toBeTruthy();
      expect(
        label.compareDocumentPosition(
          screen.getByText("settingPanel.baseMap")
        ) & following
      ).toBeTruthy();
    });

    it("shows in 3D Smooth", function () {
      runInAction(() => {
        terria.mainViewer.viewerOptions = { useTerrain: false };
      });
      renderWithContexts(<SettingPanel />, viewState);
      expect(
        screen.queryByText("settingPanel.groundTransparency")
      ).not.toBeNull();
    });

    it("is hidden in 2D", function () {
      runInAction(() => {
        terria.mainViewer.viewerMode = ViewerMode.Leaflet;
      });
      renderWithContexts(<SettingPanel />, viewState);
      expect(screen.queryByText("settingPanel.groundTransparency")).toBeNull();
    });
  });
});
