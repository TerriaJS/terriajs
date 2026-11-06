import { Button, ButtonGroup } from "@terria/design-system";
import { MinusIcon, PlusIcon, WorldMapIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  ZOOM_CONTROL_ID,
  resetView,
  zoomIn,
  zoomOut
} from "../../../ViewModels/MapNavigation/zoom";
import { isElementShown } from "../../elements";

type ZoomControlsProps = {
  className?: string;
};

/**
 * Zoom in, back to the home view, and zoom out, unless the map's config hides
 * the zoom element
 */
const ZoomControls = observer(
  ({ className }: ZoomControlsProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, ZOOM_CONTROL_ID)) {
      return null;
    }

    return (
      <ButtonGroup
        orientation="vertical"
        variant="secondary"
        className={clsx("tjs-zoom-controls", className)}
      >
        <Button
          isIconOnly
          aria-label={t(($) => $.zoomControl.zoomIn)}
          onPress={() => zoomIn(terria)}
        >
          <PlusIcon size={16} aria-hidden />
        </Button>
        <ButtonGroup.Separator />
        <Button
          isIconOnly
          aria-label={t(($) => $.zoomControl.zoomReset)}
          onPress={() => resetView(terria)}
        >
          <WorldMapIcon size={16} aria-hidden />
        </Button>
        <ButtonGroup.Separator />
        <Button
          isIconOnly
          aria-label={t(($) => $.zoomControl.zoomOut)}
          onPress={() => zoomOut(terria)}
        >
          <MinusIcon size={16} aria-hidden />
        </Button>
      </ButtonGroup>
    );
  }
);

export { ZoomControls };
export type { ZoomControlsProps };
