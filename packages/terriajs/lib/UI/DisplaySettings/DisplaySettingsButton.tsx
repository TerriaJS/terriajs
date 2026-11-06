import { Button } from "@terria/design-system";
import { AdjustmentsHorizontalIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";

type DisplaySettingsButtonProps = {
  className?: string;
};

/**
 * Opens the display settings. In the menu bar, or an app's own; left out when the map's config
 * hides the menu-bar-settings element
 */
const DisplaySettingsButton = observer(
  ({ className }: DisplaySettingsButtonProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, "menu-bar-settings")) {
      return null;
    }

    return (
      <Button
        variant="secondary"
        className={clsx("tjs-display-settings-button", className)}
      >
        <AdjustmentsHorizontalIcon size={16} aria-hidden />
        {t(($) => $.settingPanel.displaySettings)}
      </Button>
    );
  }
);

export { DisplaySettingsButton };
export type { DisplaySettingsButtonProps };
