import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import type { WorkbenchDataset } from "../../workbench.model";
import { datasetLegends } from "./datasetLegend.model";
import { GeneratedLegend } from "./GeneratedLegend";
import { ImageLegend } from "./ImageLegend";
import { LinkLegend } from "./LinkLegend";
import "./DatasetLegend.css";

type DatasetLegendProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/**
 * A dataset's legends, each under its title: drawn by its server, linked to
 * where it isn't an image, or drawn by the map from its items. Left out where it has none, or hides them
 */
const DatasetLegend = observer(
  ({ dataset, className }: DatasetLegendProps): ReactElement | null => {
    const { t } = useTranslation();
    const titleId = useId();
    const legends = datasetLegends(dataset);

    if (legends.length === 0) {
      return null;
    }

    return (
      <ul
        className={clsx(
          "tjs-dataset-legend tds-stack tds-flex-gap-sm",
          className
        )}
      >
        {legends.map((legend, index) => (
          <li key={index} className="tds-stack tds-flex-gap-xs">
            {legend.title && (
              <p id={`${titleId}-${index}`} className="tds-body-sm tds-medium">
                {legend.title}
              </p>
            )}
            {legend.kind === "image" && (
              <ImageLegend
                legend={legend}
                alt={t(($) => $.legend.imageAlt, { name: dataset.name })}
              />
            )}
            {legend.kind === "link" && <LinkLegend legend={legend} />}
            {legend.kind === "generated" && (
              <GeneratedLegend
                legend={legend}
                labelledBy={legend.title ? `${titleId}-${index}` : undefined}
              />
            )}
          </li>
        ))}
      </ul>
    );
  }
);

export { DatasetLegend };
export type { DatasetLegendProps };
