import { Label, SliderPrimitive } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { setDatasetOpacity, type WorkbenchDataset } from "../workbench.model";

type DatasetOpacitySliderProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/**
 * How see-through a dataset is, as a percentage. Left out where it can't be
 * changed
 */
const DatasetOpacitySlider = observer(
  ({ dataset, className }: DatasetOpacitySliderProps): ReactElement | null => {
    const { t } = useTranslation();

    if (dataset.opacity === undefined) {
      return null;
    }

    return (
      <SliderPrimitive
        minValue={0}
        maxValue={1}
        step={0.01}
        formatOptions={{ style: "percent" }}
        value={dataset.opacity}
        onChange={(value) =>
          setDatasetOpacity(dataset, Array.isArray(value) ? value[0] : value)
        }
        className={clsx("tjs-dataset-opacity-slider", className)}
      >
        <Label>{t(($) => $.workbench.opacityLabel)}</Label>
        <SliderPrimitive.Output />
        <SliderPrimitive.Track>
          <SliderPrimitive.Fill />
          <SliderPrimitive.Thumb />
        </SliderPrimitive.Track>
      </SliderPrimitive>
    );
  }
);

export { DatasetOpacitySlider };
export type { DatasetOpacitySliderProps };
