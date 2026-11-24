import { Alert, Breadcrumbs, Button, Skeleton } from "@terria/design-system";
import { clsx } from "clsx";
import { Parser } from "html-to-react";
import { observer } from "mobx-react";
import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode
} from "react";
import { useTranslation } from "react-i18next";
import markdownToHtml from "../../../Core/markdownToHtml";
import CatalogMemberMixin, {
  getName
} from "../../../ModelMixins/CatalogMemberMixin";
import type { BaseModel } from "../../../Models/Definition/Model";
import HasLocalData from "../../../Models/HasLocalData";
import getAncestors from "../../../Models/getAncestors";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  loadDetailsAgain,
  previewCatalogMember
} from "../Catalog/dataCatalog.model";
import "./Preview.css";

const htmlParser = Parser();

const HEADING_TAG = /<(\/?)h([1-6])\b/gi;

// React elements for a member's Markdown and HTML, which markdownToHtml makes
// safe. Its headings move down to nest under the heading of the part they're
// in, keeping their order to each other, and stop at the last level, 6. The
// parser builds them from the HTML's own tags, typed only as any
const toReact = (markdown: string, underLevel: number): ReactNode => {
  const html = markdownToHtml(markdown);
  const levels = [...html.matchAll(HEADING_TAG)].map(([, , level]) =>
    Number(level)
  );
  const shift = underLevel + 1 - Math.min(...levels);
  const nested = html.replace(
    HEADING_TAG,
    (_, close: string, level: string) =>
      `<${close}h${Math.min(6, Number(level) + shift)}`
  );

  return htmlParser.parse(nested) as ReactNode;
};

/** What a preview for a type is given: the member being previewed */
type PreviewRendererProps = {
  previewed: BaseModel;
};

const PreviewedContext = createContext<BaseModel | undefined>(undefined);

/** The member the preview around it shows, for a part of an app's own */
const usePreviewed = (): BaseModel => {
  const previewed = useContext(PreviewedContext);
  if (!previewed) throw new Error("usePreviewed is only used in a Preview");
  return previewed;
};

type PreviewRootProps = PreviewRendererProps & {
  className?: string;
  children?: ReactNode;
};

/**
 * A preview of a catalogue member, made of its parts: a body that scrolls
 * over a footer. An app's preview recomposes them, with parts of its own
 */
const PreviewRoot = ({
  previewed,
  className,
  children
}: PreviewRootProps): ReactElement => (
  <PreviewedContext.Provider value={previewed}>
    <div className={clsx("tjs-preview", className)}>{children}</div>
  </PreviewedContext.Provider>
);

type PreviewTitleProps = {
  className?: string;
};

/** The previewed member's name, as the preview's heading: level 3, under
 * the explorer window's title */
const PreviewTitle = observer(
  ({ className }: PreviewTitleProps): ReactElement => (
    <h3 className={clsx("tjs-preview__title tds-h6 tds-medium", className)}>
      {getName(usePreviewed())}
    </h3>
  )
);

type PreviewPartProps = {
  className?: string;
  children?: ReactNode;
};

/** What the preview shows of its member, read as one text that scrolls */
const PreviewBody = ({
  className,
  children
}: PreviewPartProps): ReactElement => (
  <div className={clsx("tjs-preview__body tds-flow tds-p-lg", className)}>
    {children}
  </div>
);

/** A bar along the preview's bottom, for where its member is and actions */
const PreviewFooter = ({
  className,
  children
}: PreviewPartProps): ReactElement => (
  <div className={clsx("tjs-preview__footer tds-row tds-px-lg", className)}>
    {children}
  </div>
);

type PreviewBreadcrumbsProps = {
  className?: string;
};

/**
 * Where the previewed member is in the catalogue: the groups it's in, from
 * the top, then itself. Pressing a group previews it
 */
const PreviewBreadcrumbs = observer(
  ({ className }: PreviewBreadcrumbsProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const previewed = usePreviewed();
    const trail = [...getAncestors(previewed), previewed];

    return (
      <Breadcrumbs
        aria-label={t(($) => $.preview.whereInCatalogue)}
        className={clsx("tjs-preview__breadcrumbs", className)}
        onAction={(id) => void previewCatalogMember(viewState, id)}
      >
        {trail.map((member) => (
          <Breadcrumbs.Item key={member.uniqueId} id={member.uniqueId}>
            {getName(member)}
          </Breadcrumbs.Item>
        ))}
      </Breadcrumbs>
    );
  }
);

type PreviewDescriptionProps = {
  className?: string;
};

/** The previewed member's description. Left out for a member without one */
const PreviewDescription = observer(
  ({ className }: PreviewDescriptionProps): ReactElement | null => {
    const previewed = usePreviewed();
    const description = CatalogMemberMixin.isMixedInto(previewed)
      ? previewed.description
      : undefined;
    if (!description) return null;

    return (
      <div
        className={clsx(
          "tjs-preview__description tds-body-sm tds-rich-text tds-flow",
          className
        )}
      >
        {toReact(description, 3)}
      </div>
    );
  }
);

/**
 * What to know of the previewed member before its description: that it may
 * be having issues, that it's only in this browser, or, with nothing to
 * describe it, that its provider knows more. Nothing when none applies
 */
const PreviewNotes = observer((): ReactElement | null => {
  const previewed = usePreviewed();
  const { t } = useTranslation();
  if (!CatalogMemberMixin.isMixedInto(previewed)) return null;

  const isLocal = HasLocalData.is(previewed) && previewed.hasLocalData;
  const isUndescribed =
    !isLocal && !previewed.hasDescription && !previewed.hideDefaultDescription;

  return (
    <>
      {previewed.isExperiencingIssues && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {t(($) => $.preview.mayBeExperiencingIssues)}
            </Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      {isLocal && (
        <p className="tds-body-sm">{t(($) => $.description.dataLocal)}</p>
      )}
      {isUndescribed && (
        <p className="tds-body-sm">{t(($) => $.description.dataNotLocal)}</p>
      )}
    </>
  );
});

type PreviewLoadingProps = {
  className?: string;
};

/** Blocks where the previewed member's details go, while they load */
const PreviewLoading = ({ className }: PreviewLoadingProps): ReactElement => {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-label={t(($) => $.dataCatalog.loadingDetails)}
      className={clsx("tjs-preview__loading tds-stack", className)}
    >
      <Skeleton className="tjs-preview__loading-map" />
      <Skeleton className="tjs-preview__loading-title" />
      <Skeleton className="tjs-preview__loading-line" />
      <Skeleton className="tjs-preview__loading-line" />
    </div>
  );
};

type PreviewLoadErrorProps = {
  className?: string;
};

/** Says the previewed member's details couldn't load, and loads them again */
const PreviewLoadError = ({
  className
}: PreviewLoadErrorProps): ReactElement => {
  const previewed = usePreviewed();
  const { t } = useTranslation();

  return (
    <Alert
      status="danger"
      role="alert"
      className={clsx("tjs-preview__load-error", className)}
    >
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{t(($) => $.dataCatalog.datasetLoadError)}</Alert.Title>
        <Alert.Description>
          {t(($) => $.dataCatalog.datasetLoadErrorHint)}
        </Alert.Description>
      </Alert.Content>
      <Button
        size="sm"
        variant="outline"
        onPress={() => void loadDetailsAgain(previewed)}
      >
        {t(($) => $.dataCatalog.retry)}
      </Button>
    </Alert>
  );
};

const Preview = Object.assign(PreviewRoot, {
  Body: PreviewBody,
  Breadcrumbs: PreviewBreadcrumbs,
  Description: PreviewDescription,
  Footer: PreviewFooter,
  LoadError: PreviewLoadError,
  Loading: PreviewLoading,
  Notes: PreviewNotes,
  Title: PreviewTitle
});

export { Preview, usePreviewed };
export type {
  PreviewBreadcrumbsProps,
  PreviewDescriptionProps,
  PreviewLoadErrorProps,
  PreviewLoadingProps,
  PreviewPartProps,
  PreviewRendererProps,
  PreviewRootProps,
  PreviewTitleProps
};
