import { Button, Surface } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { formatDistance } from "../../../ViewModels/MapNavigation/Measurement";
import { measurementFor } from "./measure.model";

type MeasureReadoutProps = {
  className?: string;
};

/** While measuring, the distance so far, or how to start, until the user's done */
const MeasureReadout = observer(
  ({ className }: MeasureReadoutProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const measurement = measurementFor(terria);

    if (!measurement.active) {
      return null;
    }

    return (
      <Surface
        role="status"
        className={clsx(
          "tjs-measure-readout tds-row tds-flex-gap-md tds-py-sm tds-px-md",
          className
        )}
      >
        <p className="tds-body-sm">
          {formatDistance(measurement.distanceMetres) ||
            t(($) => $.models.userDrawing.clickToAddFirstPoint)}
        </p>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => measurement.stop()}
        >
          {t(($) => $.models.userDrawing.btnDone)}
        </Button>
      </Surface>
    );
  }
);

export { MeasureReadout };
export type { MeasureReadoutProps };
