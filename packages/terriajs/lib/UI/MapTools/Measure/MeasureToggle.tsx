import { ToggleButton } from "@terria/design-system";
import { RulerMeasureIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useEffect, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { measurementFor } from "./measure.model";

type MeasureToggleProps = {
  className?: string;
};

/**
 * Measures the distance along the points clicked on the map while it's on.
 * Fits a vertical ButtonGroup among the map's other tools
 */
const MeasureToggle = observer(
  ({ className }: MeasureToggleProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const measurement = measurementFor(terria);

    // A measurement left on would keep taking the map's clicks
    useEffect(() => () => measurement.stop(), [measurement]);

    return (
      <ToggleButton
        isIconOnly
        aria-label={t(($) => $.measure.measureDistance)}
        isSelected={measurement.active}
        onChange={(isMeasuring) =>
          isMeasuring ? measurement.start() : measurement.stop()
        }
        className={clsx("tjs-measure-toggle", className)}
      >
        <RulerMeasureIcon size={16} aria-hidden />
      </ToggleButton>
    );
  }
);

export { MeasureToggle };
export type { MeasureToggleProps };
