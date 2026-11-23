import { Link } from "@terria/design-system";
import { clsx } from "clsx";
import type { CSSProperties, ReactElement, SyntheticEvent } from "react";
import type { ImageLegend as ImageLegendModel } from "./datasetLegend.model";
import "./ImageLegend.css";

type ImageLegendProps = {
  legend: ImageLegendModel;
  /** Says what the image is, as its server draws it */
  alt: string;
  className?: string;
};

// A legend drawn at other than its own size, once its size is known
const scaleOnLoad =
  (scaling: number) =>
  (event: SyntheticEvent<HTMLImageElement>): void => {
    const image = event.currentTarget;
    image.width = image.naturalWidth * scaling;
  };

/**
 * A legend its server draws: the image, on its own background where it has
 * one, opening in a new tab where it can
 */
const ImageLegend = ({
  legend,
  alt,
  className
}: ImageLegendProps): ReactElement => {
  const image = (
    <img
      src={legend.src}
      alt={alt}
      onLoad={
        legend.imageScaling === 1 ? undefined : scaleOnLoad(legend.imageScaling)
      }
    />
  );

  // Its own background, for its CSS to draw and to pick a text colour from
  const background = legend.backgroundColor
    ? ({ "--_legend-bg": legend.backgroundColor } as CSSProperties)
    : undefined;

  const classes = clsx(
    "tjs-image-legend",
    background && "tjs-legend-background",
    className
  );

  return legend.href ? (
    <Link
      href={legend.href}
      target="_blank"
      rel="noreferrer noopener"
      className={classes}
      style={background}
    >
      {image}
    </Link>
  ) : (
    <span className={classes} style={background}>
      {image}
    </span>
  );
};

export { ImageLegend };
export type { ImageLegendProps };
