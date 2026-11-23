import { Button } from "@terria/design-system";
import { InfoCircleIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { showAboutDataset, type WorkbenchDataset } from "../workbench.model";

type AboutDatasetButtonProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/** Shows what a dataset is about in the catalogue, unless it says not to */
const AboutDatasetButton = observer(
  ({ dataset, className }: AboutDatasetButtonProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();

    return (
      <Button
        size="sm"
        variant="outline"
        isDisabled={!dataset.canShowAbout}
        onPress={() => showAboutDataset(viewState, dataset)}
        className={clsx("tjs-about-dataset-button", className)}
      >
        <InfoCircleIcon aria-hidden />
        {t(($) => $.workbench.aboutData)}
      </Button>
    );
  }
);

export { AboutDatasetButton };
export type { AboutDatasetButtonProps };
