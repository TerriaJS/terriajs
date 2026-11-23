import { Button, TooltipPrimitive } from "@terria/design-system";
import {
  CollapseIcon,
  EyeClosedIcon,
  EyeIcon,
  TrashIcon
} from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";
import {
  allDatasetsHidden,
  anyDatasetOpen,
  removeAllDatasets,
  setAllDatasetsOpen,
  setAllDatasetsShown
} from "./workbench.model";
import "./WorkbenchActions.css";

type WorkbenchActionProps = {
  className?: string;
};

/** Hides every dataset while any is shown; shows them all once all are hidden */
const ShowAllDatasetsButton = observer(
  ({ className }: WorkbenchActionProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const showAll = allDatasetsHidden(terria);
    const label = showAll
      ? t(($) => $.workbench.enableAll)
      : t(($) => $.workbench.disableAll);

    return (
      <TooltipPrimitive>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          aria-label={label}
          onPress={() => setAllDatasetsShown(terria, showAll)}
          className={clsx("tjs-show-all-datasets-button", className)}
        >
          {showAll ? <EyeClosedIcon aria-hidden /> : <EyeIcon aria-hidden />}
        </Button>
        <TooltipPrimitive.Content>
          <TooltipPrimitive.Arrow />
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive>
    );
  }
);

/** Closes every dataset while any is open; opens them all once all are closed */
const CollapseAllDatasetsButton = observer(
  ({ className }: WorkbenchActionProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const open = anyDatasetOpen(terria);
    const label = open
      ? t(($) => $.workbench.collapseAll)
      : t(($) => $.workbench.expandAll);

    return (
      <TooltipPrimitive>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          aria-label={label}
          onPress={() => setAllDatasetsOpen(terria, !open)}
          className={clsx(
            "tjs-collapse-all-datasets-button",
            !open && "tjs-collapse-all-datasets-button--expand",
            className
          )}
        >
          <CollapseIcon aria-hidden />
        </Button>
        <TooltipPrimitive.Content>
          <TooltipPrimitive.Arrow />
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive>
    );
  }
);

/**
 * Removes every dataset from the map. Left out when the map's config hides
 * the workbench-remove-all element
 */
const RemoveAllDatasetsButton = observer(
  ({ className }: WorkbenchActionProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, "workbench-remove-all")) {
      return null;
    }

    const label = t(($) => $.workbench.removeAll);

    return (
      <TooltipPrimitive>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          aria-label={label}
          onPress={() => removeAllDatasets(terria)}
          className={clsx("tjs-remove-all-datasets-button", className)}
        >
          <TrashIcon aria-hidden />
        </Button>
        <TooltipPrimitive.Content>
          <TooltipPrimitive.Arrow />
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive>
    );
  }
);

/** The workbench's actions for every dataset at once */
const WorkbenchActions = ({
  className
}: WorkbenchActionProps): ReactElement => (
  <div
    className={clsx(
      "tjs-workbench-actions tds-row tds-flex-gap-2xs",
      className
    )}
  >
    <ShowAllDatasetsButton />
    <CollapseAllDatasetsButton />
    <RemoveAllDatasetsButton />
  </div>
);

export {
  CollapseAllDatasetsButton,
  RemoveAllDatasetsButton,
  ShowAllDatasetsButton,
  WorkbenchActions
};
export type { WorkbenchActionProps };
