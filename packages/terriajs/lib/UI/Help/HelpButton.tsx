import { Button } from "@terria/design-system";
import { HelpCircleIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";

type HelpButtonProps = {
  className?: string;
};

/**
 * Opens help. In the menu bar, or an app's own; left out when the map's config
 * hides the menu-bar-help element
 */
const HelpButton = observer(
  ({ className }: HelpButtonProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, "menu-bar-help")) {
      return null;
    }

    return (
      <Button
        variant="secondary"
        className={clsx("tjs-help-button", className)}
      >
        <HelpCircleIcon size={16} aria-hidden />
        {t(($) => $.helpPanel.btnText)}
      </Button>
    );
  }
);

export { HelpButton };
export type { HelpButtonProps };
