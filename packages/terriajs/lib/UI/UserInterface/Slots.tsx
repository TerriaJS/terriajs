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

/**
 * The side panel, drawn whole in the space it's placed in: by default, the
 * map's branding, location search, adding data and its datasets in a
 * SidePanelFrame. A replacement puts its own contents in a SidePanelFrame to
 * keep the panel's look
 */
type SidePanelProps = {
  /** The app's version, from the entry's version */
  version?: string;
};

/**
 * The parts of the new UI a map can replace whole, each with the props it's
 * given. A part becomes a slot only when a map needs to replace it while
 * keeping the rest; anything else is built from the exported components
 */
interface UISlots {
  SidePanel: ComponentType<SidePanelProps>;
  /** Given the app's own items, from the entry's menuItems, as children */
  MenuBar: ComponentType<MenuBarProps>;
  /**
   * The story editor, drawn whole: by default, playing and sharing the story
   * and its scenes in a StoryPanelFrame. A replacement puts its own sections
   * in a StoryPanelFrame, which opens and closes with the story editor
   */
  StoryPanel: ComponentType;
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
  // TypeScript can't tie the union of slots' components to this slot's props
  const fill = (component: UISlots[Name]): ReactElement =>
    createElement(component as ComponentType<typeof props>, props);
  if (!replacement) return fill(defaultComponent);

  return (
    <SlotsContext.Provider value={inside}>
      {fill(replacement)}
    </SlotsContext.Provider>
  );
};

export { Slot, UISlotsProvider };
export type { SidePanelProps, SlotProps, UISlots, UISlotsProviderProps };
