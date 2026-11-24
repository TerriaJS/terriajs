import { MapIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  detailsLoadFailed,
  isLoadingDetails
} from "../Catalog/dataCatalog.model";
import { Preview, type PreviewRendererProps } from "./Preview";
import { usePreviewRenderer } from "./PreviewRenderers";
import "./DataPreview.css";

// The previewed member's details: blocks while they load, then its name
// with what it is, and why the rest couldn't load
const DefaultDetails = observer(
  ({ previewed }: PreviewRendererProps): ReactElement => {
    if (isLoadingDetails(previewed)) return <Preview.Loading />;

    return (
      <>
        <Preview.Title />
        <Preview.Notes />
        {detailsLoadFailed(previewed) && <Preview.LoadError />}
        <Preview.Description />
      </>
    );
  }
);

// What any member's preview shows, unless an app has its own for its type
// or its kind
const DefaultPreview = ({ previewed }: PreviewRendererProps): ReactElement => (
  <Preview previewed={previewed}>
    <Preview.Body>
      <DefaultDetails previewed={previewed} />
    </Preview.Body>
    <Preview.Footer>
      <Preview.Breadcrumbs />
    </Preview.Footer>
  </Preview>
);

type DataPreviewProps = {
  className?: string;
};

/**
 * The preview of what's chosen in the data catalogue: an app's preview for
 * its type or its kind, or the default. Asks for something to preview while nothing is
 */
const DataPreview = observer(
  ({ className }: DataPreviewProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const previewed = viewState.previewedItem;
    const Renderer = usePreviewRenderer(previewed) ?? DefaultPreview;

    return (
      <div className={clsx("tjs-data-preview", className)}>
        {previewed ? (
          <Renderer previewed={previewed} />
        ) : (
          <div className="tjs-data-preview__empty tds-stack tds-body-sm">
            <MapIcon aria-hidden />
            <p>{t(($) => $.dataCatalog.selectToSeeDetails)}</p>
          </div>
        )}
      </div>
    );
  }
);

export { DataPreview };
export type { DataPreviewProps };
