import { Label, ToggleButton, ToggleButtonGroup } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import {
  hasTerrain,
  setTerrainSide,
  terrainSide,
  type TerrainSide
} from "../../ViewModels/MapSettings";

type TerrainSettingsProps = {
  className?: string;
};

/** Which side of a split map terrain shows on. Only with 3D terrain */
const TerrainSettings = observer(
  ({ className }: TerrainSettingsProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const labelId = useId();

    if (!hasTerrain(terria)) {
      return null;
    }

    return (
      <div
        className={clsx(
          "tjs-terrain-settings tds-stack tds-flex-gap-sm",
          className
        )}
      >
        <Label id={labelId} elementType="span">
          {t(($) => $.settingPanel.terrain.sideLabel)}
        </Label>
        <ToggleButtonGroup
          aria-labelledby={labelId}
          fullWidth
          size="sm"
          disallowEmptySelection
          selectedKeys={[terrainSide(terria)]}
          onSelectionChange={(keys) => {
            const [side] = keys;
            if (side) setTerrainSide(terria, side as TerrainSide);
          }}
        >
          <ToggleButton id="left">
            {t(($) => $.settingPanel.terrain.left)}
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="both">
            {t(($) => $.settingPanel.terrain.both)}
          </ToggleButton>
          <ToggleButtonGroup.Separator />
          <ToggleButton id="right">
            {t(($) => $.settingPanel.terrain.right)}
          </ToggleButton>
        </ToggleButtonGroup>
      </div>
    );
  }
);

export { TerrainSettings };
export type { TerrainSettingsProps };
