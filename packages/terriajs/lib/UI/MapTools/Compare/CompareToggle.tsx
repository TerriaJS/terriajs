import { ToggleButton } from "@terria/design-system";
import { SplitIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  isSplitterDisabled,
  setSplitterShown
} from "../../../ViewModels/MapNavigation/splitter";
import { isSplitterShown } from "./splitter.model";

type CompareToggleProps = {
  className?: string;
};

/**
 * Splits the map for side-by-side comparison, or joins it again. Left out where
 * the map can't be split or its config hides it; fits a vertical ButtonGroup
 * among the map's other tools
 */
const CompareToggle = observer(
  ({ className }: CompareToggleProps): ReactElement | null => {
    const viewState = useViewState();
    const { terria } = viewState;
    const { t } = useTranslation();

    if (!isSplitterShown(terria)) {
      return null;
    }

    return (
      <ToggleButton
        isIconOnly
        aria-label={t(($) => $.splitterTool.toggleSplitterToolTitle)}
        isSelected={terria.showSplitter}
        isDisabled={isSplitterDisabled(viewState)}
        onChange={(isComparing) => setSplitterShown(terria, isComparing)}
        className={clsx("tjs-compare-toggle", className)}
      >
        <SplitIcon size={16} aria-hidden />
      </ToggleButton>
    );
  }
);

export { CompareToggle };
export type { CompareToggleProps };
