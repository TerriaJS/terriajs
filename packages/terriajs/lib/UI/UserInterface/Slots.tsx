import {
  createContext,
  createElement,
  useContext,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type ReactElement,
  type ReactNode
} from "react";
import type { MenuBarProps } from "./MenuBar/MenuBar";

/** What fills the side panel. Nothing yet: the panel is empty for now */
type SidePanelProps = Record<never, never>;

/**
 * The parts of the new UI a map can replace whole, each with the props it's
 * given. A part becomes a slot only when a map needs to replace it while
 * keeping the rest; anything else is built from the exported components
 */
interface UISlots {
  SidePanel: ComponentType<SidePanelProps>;
  /** Given the app's own items, from the entry's menuItems, as children */
  MenuBar: ComponentType<MenuBarProps>;
}

// Only an app's replacements: each slot's default is given where it's rendered
const SlotsContext = createContext<Partial<UISlots>>({});

type UISlotsProviderProps = {
  /** Replacements for some slots; the rest keep what's above */
  slots?: Partial<UISlots>;
  children?: ReactNode;
};

/** Replaces slots for everything inside it */
const UISlotsProvider = ({
  slots,
  children
}: UISlotsProviderProps): ReactElement => {
  const above = useContext(SlotsContext);
  const merged = useMemo(() => {
    const given = Object.fromEntries(
      Object.entries(slots ?? {}).filter(([, slot]) => slot !== undefined)
    );
    return { ...above, ...given };
  }, [above, slots]);

  return (
    <SlotsContext.Provider value={merged}>{children}</SlotsContext.Provider>
  );
};

type SlotProps<Name extends keyof UISlots> = {
  name: Name;
  /** What fills the slot unless an app replaces it */
  defaultComponent: UISlots[Name];
} & ComponentProps<UISlots[Name]>;

/**
 * Renders what fills the named slot here, with the slot's props: an app's
 * replacement, or its default. Inside a replacement, the slot is its default
 * again, so a replacement that renders the slot wraps the default rather than
 * itself
 */
const Slot = <Name extends keyof UISlots>({
  name,
  defaultComponent,
  ...props
}: SlotProps<Name>): ReactElement => {
  const slots = useContext(SlotsContext);
  const replacement = slots[name];
  const inside = useMemo(
    () => ({ ...slots, [name]: undefined }),
    [slots, name]
  );
  if (!replacement) return createElement(defaultComponent, props);

  return (
    <SlotsContext.Provider value={inside}>
      {createElement(replacement, props)}
    </SlotsContext.Provider>
  );
};

export { Slot, UISlotsProvider };
export type { SidePanelProps, SlotProps, UISlots, UISlotsProviderProps };
