import { Button, SortableList } from "@terria/design-system";
import { PlusIcon, TrashIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { reorderScenes, storyScenes } from "./stories.model";
import "./SceneList.css";

type SceneListProps = {
  className?: string;
};

/**
 * The story's scenes: how many there are, removing them all, the scenes in
 * the story's order, each with its title and a glance at its text, and
 * capturing a new one. Dragging a scene by its grip moves it in the story.
 * Only the scenes scroll, once they don't fit, so capturing one stays in
 * view below them. Removing and capturing scenes aren't wired up yet, so
 * their buttons are disabled
 */
const SceneList = observer(({ className }: SceneListProps): ReactElement => {
  const { terria } = useViewState();
  const { t } = useTranslation();
  const headingId = useId();
  const scenes = storyScenes(terria);

  return (
    <div className={clsx("tjs-scene-list", className)}>
      <div className="tds-row tds-items-center tds-justify-between">
        <h3 id={headingId} className="tjs-scene-list__heading">
          {t(($) => $.story.scenesCount, { count: scenes.length })}
        </h3>
        <Button size="sm" variant="ghost" isDisabled>
          <TrashIcon aria-hidden />
          {t(($) => $.story.removeAllStories)}
        </Button>
      </div>
      {scenes.length > 0 && (
        <div className="tjs-scene-list__scroll">
          <SortableList
            aria-labelledby={headingId}
            items={scenes}
            getItemText={(scene) => scene.title}
            dragFrom="handle"
            dropIndicator="item"
            onReorder={(event) => reorderScenes(terria, event)}
          >
            {(scene, { isDragging }) => (
              <div
                className="tjs-scene-list__scene tds-row tds-items-center tds-flex-gap-sm"
                data-dragging={isDragging || undefined}
              >
                <SortableList.DragHandle />
                <div className="tjs-scene-list__text">
                  <span className="tjs-scene-list__title">{scene.title}</span>
                  {scene.summary && (
                    <p className="tjs-scene-list__summary">{scene.summary}</p>
                  )}
                </div>
              </div>
            )}
          </SortableList>
        </div>
      )}
      <Button fullWidth isDisabled>
        <PlusIcon aria-hidden />
        {t(($) => $.story.captureScene)}
      </Button>
    </div>
  );
});

export { SceneList };
export type { SceneListProps };
