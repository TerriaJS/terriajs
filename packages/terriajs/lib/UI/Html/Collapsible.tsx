import { Disclosure } from "@terria/design-system";
import { MinusIcon, PlusIcon } from "@terria/design-system-icons";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  defineCustomComponent,
  useCustomComponentContext
} from "./CustomComponents";
import { Html } from "./Html";
import { markdownToUncleanHtml } from "./markdownToUncleanHtml";
import "./Collapsible.css";

type CollapsibleProps = {
  /** Markdown, on one line */
  title?: string;
  /** Whether it starts open */
  isOpen?: boolean;
  /** Its indicator goes after its title rather than before it */
  isIndicatorAfter?: boolean;
  /** A chevron unless given */
  indicator?: "plus";
  children?: ReactNode;
};

/** Contents under a title that opens and closes them */
const Collapsible = ({
  title,
  isOpen,
  isIndicatorAfter = false,
  indicator,
  children
}: CollapsibleProps): ReactElement => {
  const { t } = useTranslation();
  const { headingLevel } = useCustomComponentContext();

  return (
    <Disclosure defaultExpanded={isOpen} className="tjs-collapsible">
      {({ isExpanded }) => {
        const PlusOrMinus = isExpanded ? MinusIcon : PlusIcon;
        const mark =
          indicator === "plus" ? (
            <Disclosure.Indicator isStatic>
              <PlusOrMinus />
            </Disclosure.Indicator>
          ) : (
            <Disclosure.Indicator />
          );

        return (
          <>
            <Disclosure.Heading
              level={headingLevel}
              className="tjs-collapsible__heading tds-body-sm tds-medium"
            >
              <Disclosure.Trigger>
                {!isIndicatorAfter && mark}
                <span>
                  <Html underLevel={headingLevel} isInteractive={false}>
                    {markdownToUncleanHtml(
                      title ?? t(($) => $.html.collapsible),
                      {
                        inline: true
                      }
                    )}
                  </Html>
                </span>
                {isIndicatorAfter && mark}
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <div className="tds-flow">{children}</div>
            </Disclosure.Content>
          </>
        );
      }}
    </Disclosure>
  );
};

/**
 * `<collapsible>`: contents that open and close. Its attributes:
 *
 * - `title`: its title, as Markdown on one line. "Collapsible" without one
 * - `open`: starts open, with any value but an empty one
 * - `rightbtn`: puts its indicator after the title, with any value
 * - `btnstyle`: `plus` for a plus and minus in place of the chevron
 */
const collapsible = defineCustomComponent({
  name: "collapsible",
  hasHeading: true,
  parse: ({ title, open, rightbtn, btnstyle }): CollapsibleProps => ({
    title: title || undefined,
    isOpen: Boolean(open),
    isIndicatorAfter: Boolean(rightbtn),
    indicator: btnstyle === "plus" ? "plus" : undefined
  }),
  component: Collapsible
});

export { Collapsible, collapsible };
export type { CollapsibleProps };
