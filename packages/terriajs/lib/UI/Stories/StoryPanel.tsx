import { Button } from "@terria/design-system";
import { Share3Icon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { SceneList } from "./SceneList";
import "./StoryPanel.css";
import { StoryPanelFrame } from "./StoryPanelFrame";

type StoryPanelProps = {
  className?: string;
};

/**
 * The story editor, in its panel: playing and sharing the story, over its
 * scenes. Playing and sharing aren't wired up yet, so their buttons are
 * disabled
 */
const StoryPanel = ({ className }: StoryPanelProps): ReactElement => {
  const { t } = useTranslation();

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
      <SceneList />
    </StoryPanelFrame>
  );
};

export { StoryPanel };
export type { StoryPanelProps };
