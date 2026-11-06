import { Button, Popover } from "@terria/design-system";
import { AdjustmentsHorizontalIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";
import { DisplaySettingsPanel } from "./DisplaySettingsPanel";
import { setDisplaySettingsOpen } from "./displaySettings.model";

type DisplaySettingsButtonProps = {
  className?: string;
};

/**
 * Opens the display settings in a popover under it. In the menu bar, or an
 * app's own; left out when the map's config hides the menu-bar-settings
 * element. Anything that opens the settings panel opens it too
 */
const DisplaySettingsButton = observer(
  ({ className }: DisplaySettingsButtonProps): ReactElement | null => {
    const viewState = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(viewState.terria, "menu-bar-settings")) {
      return null;
    }

    const title = t(($) => $.settingPanel.displaySettings);
    return (
      <Popover
        isOpen={viewState.settingsPanelIsVisible}
        onOpenChange={(isOpen) => setDisplaySettingsOpen(viewState, isOpen)}
      >
        <Button
          variant="secondary"
          className={clsx("tjs-display-settings-button", className)}
        >
          <AdjustmentsHorizontalIcon aria-hidden />
          {title}
        </Button>
        <Popover.Content placement="bottom end">
          <Popover.Dialog aria-label={title}>
            <Popover.Arrow />
            <DisplaySettingsPanel />
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    );
  }
);

export { DisplaySettingsButton };
export type { DisplaySettingsButtonProps };
