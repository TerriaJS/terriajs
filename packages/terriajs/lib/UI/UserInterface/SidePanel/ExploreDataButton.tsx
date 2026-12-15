import { isMac } from "@react-aria/utils";
import { Button } from "@terria/design-system";
import { StackPlusIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useEffect, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../../elements";

type ExploreDataButtonProps = {
  className?: string;
};

/**
 * Opens the data catalogue, as does ⌘K, or Ctrl+K off a Mac, from anywhere
 * but a field being typed in. Left out, with its shortcut, when the map's
 * config hides the side-panel-add-data element
 */
const ExploreDataButton = observer(
  ({ className }: ExploreDataButtonProps): ReactElement | null => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const onMac = isMac();

    useEffect(() => {
      const onKeyDown = (event: KeyboardEvent): void => {
        const modifier = onMac ? event.metaKey : event.ctrlKey;
        // A field being typed in keeps it, for its own use
        const target = event.target as HTMLElement;
        const typing =
          target.isContentEditable || target.matches("input, textarea");
        if (
          !modifier ||
          event.altKey ||
          event.shiftKey ||
          event.key.toLowerCase() !== "k" ||
          typing ||
          !isElementShown(viewState.terria, "side-panel-add-data")
        ) {
          return;
        }

        // Before the browser's own use of it, as its search box
        event.preventDefault();
        viewState.openAddData();
      };

      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [onMac, viewState]);

    if (!isElementShown(viewState.terria, "side-panel-add-data")) {
      return null;
    }

    return (
      <Button
        variant="primary"
        onPress={() => viewState.openAddData()}
        aria-keyshortcuts={onMac ? "Meta+K" : "Control+K"}
        className={clsx("tjs-explore-data-button", className)}
      >
        <StackPlusIcon aria-hidden />
        {t(($) => $.addData.addDataBtnText)}
      </Button>
    );
  }
);

export { ExploreDataButton };
export type { ExploreDataButtonProps };
