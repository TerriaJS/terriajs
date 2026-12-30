import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { Html } from "../../Html/Html";
import { brandingHtml } from "./branding.model";
import "./Branding.css";

// The config is trusted to say where its links open
const ALLOWED_ATTRIBUTES = ["target"];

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
            <Html allowAttributes={ALLOWED_ATTRIBUTES}>{html}</Html>
          </div>
        ))}
      </div>
    );
  }
);

export { Branding };
export type { BrandingProps };
