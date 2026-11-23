import { Button } from "@terria/design-system";
import { StackPlusIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../../elements";

type ExploreDataButtonProps = {
  className?: string;
};

/**
 * Opens the data catalogue. Left out when the map's config hides the
 * side-panel-add-data element
 */
const ExploreDataButton = observer(
  ({ className }: ExploreDataButtonProps): ReactElement | null => {
    const viewState = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(viewState.terria, "side-panel-add-data")) {
      return null;
    }

    return (
      <Button
        variant="primary"
        onPress={() => viewState.openAddData()}
        className={clsx("tjs-explore-data-button", className)}
      >
        <StackPlusIcon size={16} aria-hidden />
        {t(($) => $.addData.addDataBtnText)}
      </Button>
    );
  }
);

export { ExploreDataButton };
export type { ExploreDataButtonProps };
