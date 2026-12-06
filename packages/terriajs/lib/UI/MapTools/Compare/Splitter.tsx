import { useMove } from "@terria/design-system/rac";
import { GripVerticalIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useRef, type CSSProperties, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  isSplit,
  moveSplitter,
  splitterBounds,
  startMovingSplitter,
  stopMovingSplitter
} from "./splitter.model";
import "./Splitter.css";

type SplitterProps = {
  className?: string;
};

/**
 * The line splitting the map for comparison, with a handle to drag it across
 * and along. Laid over the map, the same size as it
 */
const Splitter = observer(
  ({ className }: SplitterProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const map = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);

    const { moveProps } = useMove({
      onMoveStart: () => startMovingSplitter(terria),
      onMove: ({ deltaX, deltaY }) => {
        if (!map.current || !track.current) {
          return;
        }
        const mapRect = map.current.getBoundingClientRect();
        moveSplitter(
          terria,
          { x: deltaX / mapRect.width, y: deltaY / mapRect.height },
          splitterBounds(mapRect, track.current.getBoundingClientRect())
        );
      },
      onMoveEnd: () => stopMovingSplitter(terria)
    });

    if (!isSplit(terria)) {
      return null;
    }

    const position = {
      "--_split-x": terria.splitPosition,
      "--_split-y": terria.splitPositionVertical,
      "--_split-line-color": terria.baseMapContrastColor
    } as CSSProperties;

    return (
      <div
        ref={map}
        className={clsx("tjs-splitter", className)}
        style={position}
      >
        <div ref={track} className="tjs-splitter__track" />
        <div className="tjs-splitter__line" />
        <div
          {...moveProps}
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={t(($) => $.splitterTool.title)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(terria.splitPosition * 100)}
          className="tjs-splitter__handle"
        >
          <GripVerticalIcon size="sm" aria-hidden />
        </div>
      </div>
    );
  }
);

export { Splitter };
export type { SplitterProps };
