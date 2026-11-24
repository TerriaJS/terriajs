import { Button } from "@terria/design-system";
import { PhotoVideoIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../elements";
import { isStoryEditorOpen, setStoryEditorOpen } from "./stories.model";

type StoryButtonProps = {
  className?: string;
};

/**
 * Opens the story editor beside the map, and closes it. In the menu bar, or an app's own; left out when the map's config
 * hides the menu-bar-story element, or turns stories off
 */
const StoryButton = observer(
  ({ className }: StoryButtonProps): ReactElement | null => {
    const viewState = useViewState();
    const { terria } = viewState;
    const isOpen = isStoryEditorOpen(viewState);
    const { t } = useTranslation();

    if (
      !isElementShown(terria, "menu-bar-story") ||
      !terria.configParameters.storyEnabled
    ) {
      return null;
    }

    return (
      <Button
        variant="secondary"
        aria-expanded={isOpen}
        onPress={() => setStoryEditorOpen(viewState, !isOpen)}
        className={clsx("tjs-story-button", className)}
      >
        <PhotoVideoIcon aria-hidden />
        {t(($) => $.story.story)}
      </Button>
    );
  }
);

export { StoryButton };
export type { StoryButtonProps };
