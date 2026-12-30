import { Link } from "@terria/design-system";
import { isValidElement, type CSSProperties, type ReactNode } from "react";
import { defineCustomComponent } from "./CustomComponents";

type HtmlLinkProps = {
  /** Where it goes: a page, or an email address or phone number to open */
  href?: string;
  id?: string;
  title?: string;
  className?: string;
  style?: CSSProperties;
  /**
   * Where it's to open. Only an author who's trusted to say has one: see
   * `allowAttributes` on `Html`
   */
  target?: string;
  /** Its name, where its contents don't say it, as when they're a picture */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  children?: ReactNode;
};

// A page of this site or another, but not a place on this one, `#notes`
const pageUrl = (href: string): URL | undefined => {
  const url = URL.canParse(href, document.baseURI)
    ? new URL(href, document.baseURI)
    : undefined;
  const isPage = url?.protocol === "https:" || url?.protocol === "http:";
  return isPage && !href.startsWith("#") ? url : undefined;
};

// A style as it's written, as React takes it
const styleProps = (written: string): CSSProperties => {
  const { style } = document.createElement("a");
  style.cssText = written;

  return Object.fromEntries(
    [...style].map((name) => [
      name.startsWith("--")
        ? name
        : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
      style.getPropertyValue(name)
    ])
  );
};

// React Aria's link takes no title of its own
const withTitle =
  (title: string | undefined) =>
  (link: HTMLAnchorElement | null): void => {
    if (title) link?.setAttribute("title", title);
    else link?.removeAttribute("title");
  };

// Whether there's anything to read in it, as against only a picture
const hasText = (node: ReactNode): boolean => {
  if (Array.isArray(node)) return node.some(hasText);
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return hasText(node.props.children);
  }
  return typeof node === "string" && node.trim() !== "";
};

/**
 * A link in HTML. A page opens in a tab of its own, so the map stays, unless a
 * trusted author says where. One to another site has an arrow after its text
 */
const HtmlLink = ({
  href,
  id,
  title,
  className,
  style,
  target = "_blank",
  children,
  ...aria
}: HtmlLinkProps): ReactNode => {
  // Nowhere to go, or nowhere safe
  if (!href) return id ? <span id={id}>{children}</span> : children;

  const page = pageUrl(href);
  const isElsewhere = page && page.origin !== window.location.origin;

  return (
    <Link
      {...aria}
      ref={withTitle(title)}
      href={href}
      id={id}
      className={className}
      style={style}
      {...(page && {
        target,
        rel: "noopener noreferrer"
      })}
    >
      {/* In one element, as the link lays each it holds out in a box of its
          own, unless its author lays them out */}
      <span style={style?.display ? { display: "contents" } : undefined}>
        {children}
      </span>
      {isElsewhere && hasText(children) && <Link.Icon />}
    </Link>
  );
};

/**
 * `<a>`, Markdown's links included. An app can show its own in place of it, such
 * as its router's, or one that records what's followed.
 *
 * It leaves out `download`: the author would name a file that comes from the
 * map's own address, through its proxy
 */
const link = defineCustomComponent({
  name: "a",
  parse: ({
    href,
    id,
    title,
    style,
    target,
    class: className,
    "aria-label": label,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy
  }): HtmlLinkProps => ({
    href,
    id,
    title,
    className,
    style: style ? styleProps(style) : undefined,
    target,
    "aria-label": label,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy
  }),
  component: HtmlLink
});

export { link, HtmlLink };
export type { HtmlLinkProps };
