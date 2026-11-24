import { useExitAnimation } from "@react-aria/utils";
import { CloseButton } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, useRef, type ReactElement, type ReactNode } from "react";
import { FocusScope } from "react-aria/FocusScope";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { isStoryEditorOpen, setStoryEditorOpen } from "./stories.model";
import "./StoryPanelFrame.css";
import { useStoryPanelDrag } from "./useStoryPanelDrag";

type StoryPanelFrameProps = {
  className?: string;
  /** Its sections, each below a line across the panel */
  children?: ReactNode;
};

/**
 * The story editor's panel, at the map's right while it's open, which stays
 * usable around it. It slides in and out, and is dragged closed towards the
 * map's edge from its edge facing the map. Focus moves into it as it opens
 * and back as it closes; Escape from inside it closes it. It says what it's
 * for, over its sections. A map that replaces the story editor puts its own
 * sections in it
 */
const StoryPanelFrame = observer(
  ({ className, children }: StoryPanelFrameProps): ReactElement | null => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const headingId = useId();
    const panelRef = useRef<HTMLElement>(null);
    const isOpen = isStoryEditorOpen(viewState);
    const isExiting = useExitAnimation(panelRef, isOpen);
    const close = (): void => setStoryEditorOpen(viewState, false);
    const drag = useStoryPanelDrag({
      isShown: isOpen || isExiting,
      onClose: close
    });

    if (!isOpen && !isExiting) return null;

    return (
      <FocusScope autoFocus restoreFocus>
        <aside
          ref={panelRef}
          aria-labelledby={headingId}
          className={clsx("tjs-story-panel-frame", className)}
          data-exiting={isExiting || undefined}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) close();
          }}
          {...drag}
        >
          <CloseButton
            className="tjs-story-panel-frame__close"
            aria-label={t(($) => $.story.closeEditor)}
            onPress={close}
          />
          <div className="tjs-story-panel-frame__header">
            <h2 id={headingId} className="tds-h4">
              {t(($) => $.story.panelTitle)}
            </h2>
            <p className="tjs-story-panel-frame__intro">
              {t(($) => $.story.panelBody)}
            </p>
          </div>
          <div className="tjs-story-panel-frame__body">{children}</div>
        </aside>
      </FocusScope>
    );
  }
);

export { StoryPanelFrame };
export type { StoryPanelFrameProps };
