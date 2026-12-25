import { useObjectRef } from "@react-aria/utils";
import { ChevronRightIcon } from "@terria/design-system-icons";
import {
  Children,
  createContext,
  forwardRef,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  type ReactNode
} from "react";
import {
  Breadcrumb as AriaBreadcrumb,
  Breadcrumbs as AriaBreadcrumbs,
  type BreadcrumbProps as AriaBreadcrumbProps,
  type BreadcrumbsProps as AriaBreadcrumbsProps
} from "react-aria-components/Breadcrumbs";
import { Button as AriaButton } from "react-aria-components/Button";
import {
  Link as AriaLink,
  type LinkProps as AriaLinkProps
} from "react-aria-components/Link";
import { PreviewTrigger } from "react-aria-components/PreviewTrigger";
import { useLocalizedStrings } from "../../i18n/useLocalizedStrings";
import { PopoverContent } from "../Popover";
import "./Breadcrumbs.css";

const SeparatorContext = createContext<ReactNode>(null);

// The trail in the …'s popup, which wraps rather than collapse
const NeverCollapseContext = createContext(false);

const COLLAPSED = "data-tds-collapsed";
const MEASURING = "data-tds-measuring";

// Collapses the items between the first and the last, from the first's side,
// until the rest and the … fit the list's width; says whether it did. It
// measures with every name at its full width, the current page's too, so
// that's only cut short once every item that can give way has
const collapseToFit = (list: HTMLElement): boolean => {
  const children = [...list.children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement
  );
  const ellipsis = children.find(
    (child) => child.dataset["tds"] === "breadcrumbs-ellipsis-item"
  );
  const items = children.filter((child) => child !== ellipsis);
  list.removeAttribute(COLLAPSED);
  items.forEach((item) => {
    item.removeAttribute(COLLAPSED);
  });
  list.setAttribute(MEASURING, "");
  const fits = (): boolean => list.scrollWidth <= list.clientWidth;

  try {
    if (!ellipsis || fits()) return false;

    list.setAttribute(COLLAPSED, "");
    for (const item of items.slice(1, -1)) {
      item.setAttribute(COLLAPSED, "");
      if (fits()) break;
    }
    return true;
  } finally {
    list.removeAttribute(MEASURING);
  }
};

type BreadcrumbsProps = Omit<AriaBreadcrumbsProps<object>, "children"> & {
  children: ReactNode;
  /** Shown between items; a chevron unless set */
  separator?: ReactNode;
};

// A navigation landmark around the list of items; the last item is the
// current page. React Aria names the list: its aria-label, or "Breadcrumbs"
// in the app's language. The landmark reads that same name, not one of its
// own, or what it's labelled by: a name is only followed one step.
// Too long for its width, the items between the first and the last collapse
// into …, which shows the whole trail in a popup
const BreadcrumbsRoot = forwardRef<HTMLOListElement, BreadcrumbsProps>(
  ({ separator, children, ...props }, forwardedRef) => {
    const generatedId = useId();
    const listId = props.id ?? generatedId;
    const listRef = useObjectRef(forwardedRef);
    const neverCollapse = useContext(NeverCollapseContext);
    const [isCollapsed, setIsCollapsed] = useState(false);
    // eslint-disable-next-line @eslint-react/no-children-to-array -- the … goes between the first item and the rest
    const items = Children.toArray(children);
    const canCollapse = !neverCollapse && items.length > 2;

    // Again whenever its items or separator change, or the list's size: its
    // room, or its items, which React Aria renders after the list and which
    // wrap until they're collapsed
    useLayoutEffect(() => {
      const list = listRef.current;
      if (!list || !canCollapse) return;

      const update = (): void => {
        setIsCollapsed(collapseToFit(list));
      };
      update();
      // In the next frame: measuring resizes the list, which within the
      // observer's own callback would loop
      let frame = 0;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(update);
      });
      observer.observe(list);

      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
      };
    }, [canCollapse, children, listRef, separator]);

    const wholeTrail = (
      <NeverCollapseContext.Provider value>
        <BreadcrumbsRoot {...props} id={undefined} separator={separator}>
          {children}
        </BreadcrumbsRoot>
      </NeverCollapseContext.Provider>
    );

    return (
      <nav aria-labelledby={props["aria-labelledby"] ?? listId}>
        <SeparatorContext.Provider value={separator}>
          <AriaBreadcrumbs
            {...props}
            id={listId}
            ref={listRef}
            data-tds="breadcrumbs"
          >
            {canCollapse
              ? [
                  items[0],
                  <BreadcrumbsEllipsis key="ellipsis">
                    {isCollapsed && wholeTrail}
                  </BreadcrumbsEllipsis>,
                  ...items.slice(1)
                ]
              : children}
          </AriaBreadcrumbs>
        </SeparatorContext.Provider>
      </nav>
    );
  }
);

BreadcrumbsRoot.displayName = "Breadcrumbs";

type BreadcrumbsEllipsisProps = {
  /** The whole trail, for its popup */
  children: ReactNode;
};

// In place of the collapsed items, after the first: opens the whole trail in
// a popup while it's hovered or focused, or long pressed. Always in the list,
// hidden until items collapse, so it's measured with them
const BreadcrumbsEllipsis = ({
  children
}: BreadcrumbsEllipsisProps): React.ReactElement => {
  const separator = useContext(SeparatorContext);
  const strings = useLocalizedStrings();

  return (
    <AriaBreadcrumb data-tds="breadcrumbs-ellipsis-item">
      <PreviewTrigger>
        <AriaButton
          aria-label={strings.format("breadcrumbs.showAll")}
          data-tds="breadcrumbs-ellipsis"
        >
          …
        </AriaButton>
        <PopoverContent placement="top">
          <div data-tds="breadcrumbs-whole-trail">{children}</div>
        </PopoverContent>
      </PreviewTrigger>
      <span aria-hidden data-tds="breadcrumbs-separator">
        {separator ?? <ChevronRightIcon />}
      </span>
    </AriaBreadcrumb>
  );
};

type BreadcrumbsItemProps = Pick<
  AriaBreadcrumbProps,
  "id" | "className" | "style"
> &
  Omit<AriaLinkProps, "children" | "className" | "style"> & {
    children: ReactNode;
  };

// A link to a level above, or the current page as the last item. Without an
// href it's pressed like a button; the trail's onAction gets its id
const BreadcrumbsItem = forwardRef<HTMLLIElement, BreadcrumbsItemProps>(
  ({ id, className, style, children, ...linkProps }, ref) => {
    const separator = useContext(SeparatorContext);

    return (
      <AriaBreadcrumb
        id={id}
        className={className}
        style={style}
        ref={ref}
        data-tds="breadcrumbs-item"
      >
        {({ isCurrent }) => (
          <>
            <AriaLink {...linkProps} data-tds="breadcrumbs-link">
              {children}
            </AriaLink>
            {!isCurrent && (
              <span aria-hidden data-tds="breadcrumbs-separator">
                {separator ?? <ChevronRightIcon />}
              </span>
            )}
          </>
        )}
      </AriaBreadcrumb>
    );
  }
);

BreadcrumbsItem.displayName = "Breadcrumbs.Item";

export { BreadcrumbsRoot, BreadcrumbsItem };
export type { BreadcrumbsProps, BreadcrumbsItemProps };
