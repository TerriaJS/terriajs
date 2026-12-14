import { Label, ToggleButton, ToggleButtonGroup } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { isViewerMode } from "../../Models/ViewerMode";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { mapViewMode, selectMapViewMode } from "../../ViewModels/MapSettings";

type MapViewModeSwitcherProps = {
  className?: string;
};

/** Shows the map in 3D with terrain, in smooth 3D, or in 2D */
const MapViewModeSwitcher = observer(
  ({ className }: MapViewModeSwitcherProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const labelId = useId();

    return (
      <div
        className={clsx(
          "tjs-map-view-mode-switcher tds-stack tds-flex-gap-sm",
          className
        )}
      >
        <Label id={labelId} elementType="span">
          {t(($) => $.settingPanel.mapView)}
        </Label>
        <ToggleButtonGroup
          aria-labelledby={labelId}
          fullWidth
          size="sm"
          disallowEmptySelection
          selectedKeys={[mapViewMode(terria)]}
          onSelectionChange={(keys) => {
            const [mode] = keys;
            if (typeof mode === "string" && isViewerMode(mode)) {
              selectMapViewMode(terria, mode);
            }
          }}
        >
          <ToggleButton id="3d">
            {t(($) => $.settingPanel.viewerModeLabels.CesiumTerrain)}
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="3dsmooth">
            {t(($) => $.settingPanel.viewerModeLabels.CesiumEllipsoid)}
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="2d">
            {t(($) => $.settingPanel.viewerModeLabels.Leaflet)}
          </ToggleButton>
        </ToggleButtonGroup>
      </div>
    );
  }
);

export { MapViewModeSwitcher };
export type { MapViewModeSwitcherProps };
