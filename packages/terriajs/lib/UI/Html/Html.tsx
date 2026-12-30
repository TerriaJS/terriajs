import { useMemo, type ReactElement } from "react";
import { collapsible } from "./Collapsible";
import {
  byName,
  CustomComponentContextProvider,
  useCustomComponents,
  type CustomComponents
} from "./CustomComponents";
import { feedbackLink } from "./FeedbackLink";
import { link } from "./HtmlLink";
import { htmlToReact } from "./htmlToReact";

type HtmlProps = {
  children: string;
  /** The level of the heading it's under, which its own nest under */
  underLevel?: number;
  /**
   * Attributes to keep that are otherwise dropped. Only for an author we trust,
   * such as the map's config: `target` lets a link replace the map
   */
  allowAttributes?: readonly string[];
  /**
   * Whether it can hold what can be pressed. Not inside a button or a link:
   * links are only their text there, and so are custom components, as any of
   * them may be pressed
   */
  isInteractive?: boolean;
};

const NO_ATTRIBUTES: readonly string[] = [];

// TerriaJS's own. Made when rendering: these components show HTML too, so they
// import this file
const ownComponents = (): CustomComponents =>
  byName([collapsible, feedbackLink, link]);

/**
 * HTML from anyone, such as a catalogue's author or a server: without what
 * isn't safe, and with TerriaJS's custom components, or the app's, for their
 * tags. Markdown goes through `markdownToUncleanHtml` first.
 *
 * It has no styles of its own. Around a longer text, such as a description, put
 * an element with `tds-rich-text tds-flow`, for its lists, code, tables and the
 * space between its paragraphs
 */
const Html = ({
  children,
  underLevel = 1,
  allowAttributes = NO_ATTRIBUTES,
  isInteractive = true
}: HtmlProps): ReactElement => {
  const apps = useCustomComponents();
  const content = useMemo(
    () =>
      htmlToReact(children, {
        components: isInteractive
          ? new Map([...ownComponents(), ...apps])
          : new Map(),
        underLevel,
        allowAttributes,
        isInteractive
      }),
    [children, underLevel, apps, allowAttributes, isInteractive]
  );

  return (
    <CustomComponentContextProvider headingLevel={underLevel + 1}>
      {content}
    </CustomComponentContextProvider>
  );
};

export { Html };
export type { HtmlProps };
