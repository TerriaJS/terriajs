export type HorizontalMovement = "forward" | "backward" | "left" | "right";

/**
 * Keys that move the camera across the map, keyed by `KeyboardEvent.code`.
 * Shared by map keyboard navigation and pedestrian mode so both respond to
 * the same keys.
 */
export const HORIZONTAL_MOVEMENT_KEYS: Readonly<
  Record<KeyboardEvent["code"], HorizontalMovement>
> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "backward",
  ArrowDown: "backward",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right"
};

/**
 * True when a modifier that belongs to browser or OS shortcuts is held, so
 * map movement does not hijack them.
 */
export function hasShortcutModifier(ev: KeyboardEvent): boolean {
  return ev.ctrlKey || ev.altKey || ev.metaKey;
}

const inputNodeRe = /input|textarea|select/i;

/**
 * True when the event target accepts typed text, so its keystrokes must not
 * move the map.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return (
    inputNodeRe.test(target.nodeName) ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
