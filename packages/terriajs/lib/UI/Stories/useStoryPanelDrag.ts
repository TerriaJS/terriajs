import { useEffect, useRef, type PointerEvent } from "react";

// Before a press counts as a drag, in px
const DRAG_THRESHOLD = 8;
// Dragged past this share of its width, it closes
const DISMISS_FRACTION = 0.3;
// Or flicked faster than this, in px/ms
const VELOCITY_THRESHOLD = 0.5;
// How far it's dragged, set on the layout it's in, so what's beside it follows
const OFFSET = "--_story-panel-drag";

type Drag = {
  panel: HTMLElement;
  start: number;
  offset: number;
  last: number;
  time: number;
  velocity: number;
  isActive: boolean;
};

// Only from its left padding, the edge facing the map, and not its controls
const startsDrag = (event: PointerEvent<HTMLElement>): boolean => {
  const panel = event.currentTarget;
  const target = event.target as Element;

  return (
    event.button === 0 &&
    !target.closest("input, textarea, button, [role='button'], select, a") &&
    event.clientX - panel.getBoundingClientRect().left <=
      parseFloat(getComputedStyle(panel).paddingLeft)
  );
};

/**
 * Drag to close the story editor towards the map's right edge: past a third
 * of its width, or flicked, it closes, sliding out from where it was let go;
 * short of that it springs back. The panel is marked data-dragging meanwhile
 */
export const useStoryPanelDrag = ({
  isShown,
  onClose
}: {
  isShown: boolean;
  onClose: () => void;
}) => {
  const dragRef = useRef<Drag>();
  const layoutRef = useRef<HTMLElement | null>(null);

  // Gone from the page, it opens next time where it belongs
  useEffect(() => {
    if (!isShown) layoutRef.current?.style.removeProperty(OFFSET);
  }, [isShown]);

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    if (!startsDrag(event)) return;

    layoutRef.current = event.currentTarget.parentElement;
    dragRef.current = {
      panel: event.currentTarget,
      start: event.clientX,
      offset: 0,
      last: event.clientX,
      time: event.timeStamp,
      velocity: 0,
      isActive: false
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    const drag = dragRef.current;
    if (!drag) return;

    const delta = event.clientX - drag.start;
    if (!drag.isActive) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return;
      drag.isActive = true;
      drag.panel.toggleAttribute("data-dragging", true);
      try {
        drag.panel.setPointerCapture(event.pointerId);
      } catch {
        // The pointer may already be gone; the drag carries on without it
      }
    }

    if (event.timeStamp > drag.time) {
      drag.velocity =
        (event.clientX - drag.last) / (event.timeStamp - drag.time);
      drag.last = event.clientX;
      drag.time = event.timeStamp;
    }
    drag.offset = Math.max(0, delta);
    layoutRef.current?.style.setProperty(OFFSET, `${String(drag.offset)}px`);
  };

  // A cancelled pointer, such as a touch the browser took over, springs back
  const onPointerUp = (event: PointerEvent<HTMLElement>): void => {
    const drag = dragRef.current;
    dragRef.current = undefined;
    if (!drag?.isActive) return;

    drag.panel.removeAttribute("data-dragging");
    const closes =
      event.type !== "pointercancel" &&
      (drag.offset > drag.panel.offsetWidth * DISMISS_FRACTION ||
        drag.velocity > VELOCITY_THRESHOLD);

    // Closing, the offset stays, so it slides out from where it was let go
    if (closes) onClose();
    else layoutRef.current?.style.removeProperty(OFFSET);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp
  };
};
