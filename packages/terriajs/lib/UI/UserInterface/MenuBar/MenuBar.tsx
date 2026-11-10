import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement, ReactNode } from "react";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { DisplaySettingsButton } from "../../DisplaySettings/DisplaySettingsButton";
import { isElementShown } from "../../elements";
import { HelpButton } from "../../Help/HelpButton";
import { ShareButton } from "../../Sharing/ShareButton";
import { StoryButton } from "../../Stories/StoryButton";
import { ThemeButton } from "../Theme/ThemeButton";

type MenuBarProps = {
  /** The app's own items, after the menu bar's: a link, a menu, a user's avatar */
  children?: ReactNode;
  className?: string;
};

/**
 * The bar at the top of the map: each feature's button, then the app's own
 * items. An app's own bar, through the MenuBar slot, can place the same
 * buttons, from their features
 */
const MenuBar = observer(
  ({ children, className }: MenuBarProps): ReactElement | null => {
    const { terria } = useViewState();

    if (!isElementShown(terria, "menu-bar")) {
      return null;
    }

    return (
      <nav className={clsx("tjs-menu-bar tds-row tds-flex-gap-lg", className)}>
        <DisplaySettingsButton />
        <HelpButton />
        <StoryButton />
        <ShareButton />
        <ThemeButton />
        {children}
      </nav>
    );
  }
);

export { MenuBar };
export type { MenuBarProps };
