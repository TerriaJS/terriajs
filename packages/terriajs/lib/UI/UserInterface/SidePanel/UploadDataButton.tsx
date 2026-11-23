import { Button } from "@terria/design-system";
import { UploadIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../../elements";

type UploadDataButtonProps = {
  className?: string;
};

/**
 * Opens the user's own data, to add theirs. Left out when the map's config
 * hides the side-panel-upload-data element, or turns user data off
 */
const UploadDataButton = observer(
  ({ className }: UploadDataButtonProps): ReactElement | null => {
    const viewState = useViewState();
    const { terria } = viewState;
    const { t } = useTranslation();

    if (
      !isElementShown(terria, "side-panel-upload-data") ||
      terria.configParameters.disableUserAddedData
    ) {
      return null;
    }

    return (
      <Button
        variant="outline"
        onPress={() => viewState.openUserData()}
        className={clsx("tjs-upload-data-button", className)}
      >
        <UploadIcon size={16} aria-hidden />
        {t(($) => $.models.catalog.upload)}
      </Button>
    );
  }
);

export { UploadDataButton };
export type { UploadDataButtonProps };
