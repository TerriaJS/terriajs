import { Button } from "@terria/design-system";
import { Share3Icon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";

type ShareButtonProps = {
  className?: string;
};

/**
 * Opens sharing and printing. In the menu bar, or an app's own; left out when the map's config
 * hides the menu-bar-share element
 */
const ShareButton = observer(
  ({ className }: ShareButtonProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, "menu-bar-share")) {
      return null;
    }

    return (
      <Button
        variant="secondary"
        className={clsx("tjs-share-button", className)}
      >
        <Share3Icon size={16} aria-hidden />
        {t(($) => $.share.btnMapShareText)}
      </Button>
    );
  }
);

export { ShareButton };
export type { ShareButtonProps };
