import { Label, SliderPrimitive } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import {
  groundTransparency,
  setGroundTransparency
} from "./displaySettings.model";

type GroundTransparencySliderProps = {
  className?: string;
};

/**
 * How see-through the ground is near the camera, so what's underground shows
 * through it. Only in 3D, and left out where the map's config turns it off
 */
const GroundTransparencySlider = observer(
  ({ className }: GroundTransparencySliderProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const transparency = groundTransparency(terria);

    if (transparency === undefined) {
      return null;
    }

    return (
      <SliderPrimitive
        minValue={0}
        maxValue={100}
        value={transparency}
        onChange={(value) =>
          setGroundTransparency(terria, Array.isArray(value) ? value[0] : value)
        }
        className={clsx("tjs-ground-transparency-slider", className)}
      >
        <Label>{t(($) => $.settingPanel.groundTransparency)}</Label>
        <SliderPrimitive.Output />
        <SliderPrimitive.Track>
          <SliderPrimitive.Fill />
          <SliderPrimitive.Thumb />
        </SliderPrimitive.Track>
      </SliderPrimitive>
    );
  }
);

export { GroundTransparencySlider };
export type { GroundTransparencySliderProps };
