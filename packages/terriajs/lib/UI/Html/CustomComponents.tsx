import {
  createContext,
  createElement,
  useContext,
  useMemo,
  type ComponentType,
  type ReactElement,
  type ReactNode
} from "react";

/** A tag's attributes as they're written, by name in lower case */
type CustomAttributes = Readonly<Record<string, string | undefined>>;

type CustomComponentOptions<Props> = {
  /**
   * The tag: one of our own, such as `collapsible`, or HTML's. Not one `Html`
   * always leaves out, such as `form`
   */
  name: string;
  /**
   * Whether it shows a heading of its own, at `useCustomComponentContext`'s
   * level. The headings in it then go under that one
   */
  hasHeading?: boolean;
  /**
   * Its component's props, from the tag's attributes. Those of a tag HTML has,
   * such as `a`, are made safe first. Another's are the author's, unchecked, and
   * could run a script. So pick those it needs by name, never pass them all on
   * to an element, and put one that's a URL through `sanitizeUrl` here
   */
  parse: (attributes: CustomAttributes) => Props;
  /** Shown for the tag, with what's inside the tag as its children */
  component: ComponentType<Props & { children?: ReactNode }>;
};

/** A tag authors can write in HTML, and what shows for it */
type CustomComponent = {
  name: string;
  hasHeading?: boolean;
  render: (attributes: CustomAttributes, children: ReactNode) => ReactElement;
};

/**
 * Defines a tag for `Html`. The definition holds what it's given too, so an app
 * can replace only its component: `defineCustomComponent({ ...link, component })`
 */
const defineCustomComponent = <Props extends object>(
  options: CustomComponentOptions<Props>
): CustomComponent & CustomComponentOptions<Props> => ({
  ...options,
  // As the browser reads it, however it's written
  name: options.name.toLowerCase(),
  render: (attributes, children) =>
    createElement(options.component, options.parse(attributes), children)
});

type CustomComponents = ReadonlyMap<string, CustomComponent>;

const byName = (components: readonly CustomComponent[]): CustomComponents =>
  new Map(components.map((component) => [component.name, component]));

const CustomComponentsContext = createContext<CustomComponents>(new Map());

type CustomComponentsProviderProps = {
  /** Tags of the app's own, or its own component for one of TerriaJS's */
  components: readonly CustomComponent[];
  children?: ReactNode;
};

/** Adds tags to each `Html` inside it; the others keep what's above */
const CustomComponentsProvider = ({
  components,
  children
}: CustomComponentsProviderProps): ReactElement => {
  const above = useContext(CustomComponentsContext);
  const merged = useMemo(
    () => new Map([...above, ...byName(components)]),
    [above, components]
  );

  return (
    <CustomComponentsContext.Provider value={merged}>
      {children}
    </CustomComponentsContext.Provider>
  );
};

/** The app's own tags here, by name */
const useCustomComponents = (): CustomComponents =>
  useContext(CustomComponentsContext);

type CustomComponentContextValue = {
  /** The level for a heading of the component's own, to nest where it is */
  headingLevel: number;
};

const CustomComponentContext = createContext<
  CustomComponentContextValue | undefined
>(undefined);

type CustomComponentContextProviderProps = {
  headingLevel: number;
  children?: ReactNode;
};

/** Says what level headings are at in it */
const CustomComponentContextProvider = ({
  headingLevel,
  children
}: CustomComponentContextProviderProps): ReactElement => {
  // HTML has no level after 6
  const level = Math.min(6, headingLevel);
  const context = useMemo(() => ({ headingLevel: level }), [level]);

  return (
    <CustomComponentContext.Provider value={context}>
      {children}
    </CustomComponentContext.Provider>
  );
};

/** Where the tag a component shows for is */
const useCustomComponentContext = (): CustomComponentContextValue => {
  const context = useContext(CustomComponentContext);
  if (!context) {
    throw new Error(
      "useCustomComponentContext is only used in a custom component"
    );
  }
  return context;
};

type UnderHeadingProps = {
  children?: ReactNode;
};

/** What's in a component with a heading of its own: a level under it */
const UnderHeading = ({ children }: UnderHeadingProps): ReactElement => {
  const { headingLevel } = useCustomComponentContext();

  return (
    <CustomComponentContextProvider headingLevel={headingLevel + 1}>
      {children}
    </CustomComponentContextProvider>
  );
};

export {
  byName,
  CustomComponentContextProvider,
  CustomComponentsProvider,
  defineCustomComponent,
  UnderHeading,
  useCustomComponentContext,
  useCustomComponents
};
export type {
  CustomAttributes,
  CustomComponent,
  CustomComponentContextProviderProps,
  CustomComponentContextValue,
  CustomComponentOptions,
  CustomComponents,
  CustomComponentsProviderProps
};
