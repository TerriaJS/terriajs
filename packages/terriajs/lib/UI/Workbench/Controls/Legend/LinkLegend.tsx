import { Link } from "@terria/design-system";
import { clsx } from "clsx";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import type { LinkLegend as LinkLegendModel } from "./datasetLegend.model";
import "./LinkLegend.css";

type LinkLegendProps = {
  legend: LinkLegendModel;
  className?: string;
};

/**
 * A legend that isn't an image: a link, marked as going elsewhere, that opens
 * it in a new tab
 */
const LinkLegend = ({ legend, className }: LinkLegendProps): ReactElement => {
  const { t } = useTranslation();

  return (
    <Link
      href={legend.href}
      target="_blank"
      rel="noreferrer noopener"
      className={clsx("tjs-link-legend tds-body-sm", className)}
    >
      {t(($) => $.legend.openInNewTab)}
      <Link.Icon />
    </Link>
  );
};

export { LinkLegend };
export type { LinkLegendProps };
