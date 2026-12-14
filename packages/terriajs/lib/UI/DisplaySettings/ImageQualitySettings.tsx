import {
  CheckboxPrimitive,
  Label,
  SliderPrimitive
} from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import {
  is3d,
  isLowSpecQuality,
  mapQualityDescription
} from "./displaySettings.model";
import {
  setMapQuality,
  setUseNativeResolution
} from "../../ViewModels/MapSettings";

type ImageQualitySettingsProps = {
  className?: string;
};

/**
 * The 3D map's resolution and quality, against its performance. Only in 3D
 */
const ImageQualitySettings = observer(
  ({ className }: ImageQualitySettingsProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const qualityDescriptionId = useId();

    if (!is3d(terria)) {
      return null;
    }

    return (
      <div
        className={clsx(
          "tjs-image-quality-settings tds-stack tds-flex-gap-sm",
          className
        )}
      >
        <Label elementType="span">
          {t(($) => $.settingPanel.imageOptimisation)}
        </Label>
        <CheckboxPrimitive
          isSelected={terria.useNativeResolution}
          onChange={(use) => setUseNativeResolution(terria, use)}
        >
          <CheckboxPrimitive.Content>
            <CheckboxPrimitive.Control>
              <CheckboxPrimitive.Indicator />
            </CheckboxPrimitive.Control>
            <Label>{t(($) => $.settingPanel.nativeResolutionHeader)}</Label>
          </CheckboxPrimitive.Content>
        </CheckboxPrimitive>
        <SliderPrimitive
          minValue={1}
          maxValue={3}
          step={0.1}
          aria-describedby={qualityDescriptionId}
          value={terria.baseMaximumScreenSpaceError}
          onChange={(value) =>
            setMapQuality(terria, Array.isArray(value) ? value[0] : value)
          }
        >
          <Label>{t(($) => $.settingPanel.mapQuality)}</Label>
          <SliderPrimitive.Track>
            <SliderPrimitive.Fill />
            {/* A tick at the default */}
            <SliderPrimitive.Ticks values={[2]} />
            <SliderPrimitive.Thumb />
          </SliderPrimitive.Track>
          <SliderPrimitive.Marks
            marks={[
              { value: 1, label: t(($) => $.settingPanel.qualityLabel) },
              { value: 3, label: t(($) => $.settingPanel.performanceLabel) }
            ]}
          />
        </SliderPrimitive>
        <p id={qualityDescriptionId} className="tds-body-xs">
          {mapQualityDescription(terria)}
        </p>
        {isLowSpecQuality(terria) && (
          <p className="tds-body-xs">
            {t(($) => $.settingPanel.lowPerformanceQualityNote)}
          </p>
        )}
      </div>
    );
  }
);

export { ImageQualitySettings };
export type { ImageQualitySettingsProps };
