import { Button } from "@terria/design-system";
import { ZoomIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { zoomToDataset, type WorkbenchDataset } from "../workbench.model";

type ZoomToDatasetButtonProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/** Zooms the map to a dataset, unless it says not to */
const ZoomToDatasetButton = observer(
  ({ dataset, className }: ZoomToDatasetButtonProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    return (
      <Button
        size="sm"
        variant="outline"
        isDisabled={!dataset.canZoomTo}
        onPress={() => zoomToDataset(terria, dataset)}
        className={clsx("tjs-zoom-to-dataset-button", className)}
      >
        <ZoomIcon aria-hidden />
        {t(($) => $.workbench.openFeature)}
      </Button>
    );
  }
);

export { ZoomToDatasetButton };
export type { ZoomToDatasetButtonProps };
