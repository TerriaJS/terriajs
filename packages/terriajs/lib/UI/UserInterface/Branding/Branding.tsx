import { clsx } from "clsx";
import { observer } from "mobx-react";
import { Parser } from "html-to-react";
import type { ReactElement, ReactNode } from "react";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { brandingHtml } from "./branding.model";
import "./Branding.css";

const htmlParser = Parser();

// React elements for HTML brandingHtml has made safe. The parser builds them
// from the HTML's own tags and attributes, typed only as any
const toReact = (html: string): ReactNode =>
  htmlParser.parse(html) as ReactNode;

type BrandingProps = {
  /** The app's version, shown on Terria's logo */
  version?: string;
  className?: string;
};

/** The map's logo and links, from its config, or Terria's */
const Branding = observer(
  ({ version, className }: BrandingProps): ReactElement => {
    const { terria } = useViewState();

    return (
      <div
        className={clsx(
          "tjs-branding tds-row tds-justify-center tds-flex-gap-md tds-py-sm",
          className
        )}
      >
        {brandingHtml(terria, version).map((html, index) => (
          // The config's elements, in its order
          <div key={index} className="tjs-branding__element">
            {toReact(html)}
          </div>
        ))}
      </div>
    );
  }
);

export { Branding };
export type { BrandingProps };
