import {
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type ReactElement,
  type ReactNode
} from "react";
import CatalogFunctionMixin from "../../../ModelMixins/CatalogFunctionMixin";
import GroupMixin from "../../../ModelMixins/GroupMixin";
import type { BaseModel } from "../../../Models/Definition/Model";
import type { PreviewRendererProps } from "./Preview";

type PreviewRenderer = ComponentType<PreviewRendererProps>;

/** An app's own previews, by the type of member each shows */
type PreviewRenderers = Readonly<Record<string, PreviewRenderer>>;

/** What a member is, for its preview: a group, a function to run, or an item */
type PreviewKind = "group" | "function" | "item";

/** An app's own previews for each kind of member, for the types without one */
type PreviewDefaults = Readonly<Partial<Record<PreviewKind, PreviewRenderer>>>;

type PreviewRenderersValue = {
  renderers: PreviewRenderers;
  defaults: PreviewDefaults;
};

const PreviewRenderersContext = createContext<PreviewRenderersValue>({
  renderers: {},
  defaults: {}
});

type PreviewRenderersProviderProps = {
  /** Previews for some types; the others keep what's above */
  renderers?: PreviewRenderers;
  /** Previews for some kinds of member; the others keep what's above */
  defaults?: PreviewDefaults;
  children?: ReactNode;
};

/**
 * Previews members with an app's own previews, inside it: by their type, or
 * else by their kind
 */
const PreviewRenderersProvider = ({
  renderers,
  defaults,
  children
}: PreviewRenderersProviderProps): ReactElement => {
  const above = useContext(PreviewRenderersContext);
  const merged = useMemo(
    () => ({
      renderers: { ...above.renderers, ...renderers },
      defaults: { ...above.defaults, ...defaults }
    }),
    [above, renderers, defaults]
  );

  return (
    <PreviewRenderersContext.Provider value={merged}>
      {children}
    </PreviewRenderersContext.Provider>
  );
};

const previewKind = (member: BaseModel): PreviewKind => {
  if (GroupMixin.isMixedInto(member)) return "group";
  if (CatalogFunctionMixin.isMixedInto(member)) return "function";
  return "item";
};

/**
 * The app's own preview for a member here: its type's, or its kind's. None
 * when the app has neither
 */
const usePreviewRenderer = (
  member: BaseModel | undefined
): PreviewRenderer | undefined => {
  const { renderers, defaults } = useContext(PreviewRenderersContext);
  if (!member) return undefined;

  return renderers[member.type] ?? defaults[previewKind(member)];
};

export { PreviewRenderersProvider, usePreviewRenderer };
export type {
  PreviewDefaults,
  PreviewKind,
  PreviewRenderer,
  PreviewRenderers,
  PreviewRenderersProviderProps
};
