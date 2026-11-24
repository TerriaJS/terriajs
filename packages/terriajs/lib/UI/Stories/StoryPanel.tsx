import { Button } from "@terria/design-system";
import { PlusIcon, Share3Icon, TrashIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { sceneCount } from "./stories.model";
import "./StoryPanel.css";
import { StoryPanelFrame } from "./StoryPanelFrame";

type StoryPanelProps = {
  className?: string;
};

/**
 * The story editor, in its panel: playing and sharing the story, how many
 * scenes it has, removing them all, and capturing a new one. Those aren't
 * wired up yet, so their buttons are disabled
 */
const StoryPanel = observer(({ className }: StoryPanelProps): ReactElement => {
  const { terria } = useViewState();
  const { t } = useTranslation();
  const scenes = sceneCount(terria);

  return (
    <StoryPanelFrame className={clsx("tjs-story-panel", className)}>
      <div className="tjs-story-panel__actions">
        <Button variant="secondary" fullWidth isDisabled>
          {t(($) => $.story.play)}
        </Button>
        <Button fullWidth isDisabled>
          <Share3Icon aria-hidden />
          {t(($) => $.story.share)}
        </Button>
      </div>
      <div className="tjs-story-panel__scenes">
        <div className="tds-row tds-items-center tds-justify-between">
          <h3 className="tjs-story-panel__scenes-heading">
            {t(($) => $.story.scenesCount, { count: scenes })}
          </h3>
          <Button size="sm" variant="ghost" isDisabled>
            <TrashIcon aria-hidden />
            {t(($) => $.story.removeAllStories)}
          </Button>
        </div>
        <Button fullWidth isDisabled>
          <PlusIcon aria-hidden />
          {t(($) => $.story.captureScene)}
        </Button>
      </div>
    </StoryPanelFrame>
  );
});

export { StoryPanel };
export type { StoryPanelProps };
