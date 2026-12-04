import { clsx } from "clsx";
import type { CSSProperties, ReactElement } from "react";
import { Tooltip, TooltipTrigger } from "@terria/design-system";
import type { GeneratedLegend as GeneratedLegendModel } from "./datasetLegend.model";
import "./GeneratedLegend.css";

type GeneratedLegendProps = {
  legend: GeneratedLegendModel;
  /** The id of what names the list, as its title */
  labelledBy?: string;
  className?: string;
};

/**
 * A legend the map draws from its items: each row's colour, outlined as it
 * says, or its image or marker, beside what it means, with titles above and
 * below
 */
const GeneratedLegend = ({
  legend,
  labelledBy,
  className
}: GeneratedLegendProps): ReactElement => {
  // Its own background, for its CSS to draw and to pick a text colour from
  const background = legend.backgroundColor
    ? ({ "--_legend-bg": legend.backgroundColor } as CSSProperties)
    : undefined;

  return (
    <ul
      aria-labelledby={labelledBy}
      className={clsx(
        "tjs-generated-legend tds-stack tds-flex-gap-2xs",
        background && "tjs-legend-background",
        className
      )}
      style={background}
    >
      {legend.items.map((item, index) => (
        <li
          key={index}
          className="tjs-generated-legend__item tds-row tds-items-start tds-flex-gap-sm"
          data-space-above={item.spaceAbove || undefined}
        >
          {/* What it looks like on the map; the text says what it means */}
          <span
            aria-hidden
            className="tjs-generated-legend__swatch"
            style={{ backgroundColor: item.color, border: item.outline }}
          >
            {item.image && (
              <img
                src={item.image.src}
                alt=""
                style={{ rotate: `${item.image.rotation}deg` }}
              />
            )}
          </span>
          <div className="tjs-generated-legend__titles tds-stack tds-flex-gap-0 tds-body-sm">
            {item.titleAbove && <span>{item.titleAbove}</span>}
            {item.allTitles ? (
              // Shortened: every title in a tooltip, and as its name
              <Tooltip content={item.allTitles}>
                <TooltipTrigger aria-label={item.allTitles}>
                  {item.title}
                </TooltipTrigger>
              </Tooltip>
            ) : (
              item.title && <span>{item.title}</span>
            )}
            {item.titleBelow && <span>{item.titleBelow}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
};

export { GeneratedLegend };
export type { GeneratedLegendProps };
