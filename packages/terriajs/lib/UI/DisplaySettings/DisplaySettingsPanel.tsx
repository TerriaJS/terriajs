import { clsx } from "clsx";
import type { ReactElement } from "react";
import { BaseMapSwitcher } from "./BaseMapSwitcher";
import { GroundTransparencySlider } from "./GroundTransparencySlider";
import { ImageQualitySettings } from "./ImageQualitySettings";
import { MapViewModeSwitcher } from "./MapViewModeSwitcher";
import { ShowUndergroundSetting } from "./ShowUndergroundSetting";
import { TerrainSettings } from "./TerrainSettings";
import { TimelineSetting } from "./TimelineSetting";
import "./DisplaySettingsPanel.css";

type DisplaySettingsPanelProps = {
  className?: string;
};

/**
 * How the map is shown, as the display settings popover holds it: each part
 * its own component, for an app to place its own way
 */
const DisplaySettingsPanel = ({
  className
}: DisplaySettingsPanelProps): ReactElement => (
  <div
    className={clsx(
      "tjs-display-settings-panel tds-stack tds-flex-gap-lg",
      className
    )}
  >
    <MapViewModeSwitcher />
    <ShowUndergroundSetting />
    <GroundTransparencySlider />
    <TerrainSettings />
    <BaseMapSwitcher />
    <TimelineSetting />
    <ImageQualitySettings />
  </div>
);

export { DisplaySettingsPanel };
export type { DisplaySettingsPanelProps };
