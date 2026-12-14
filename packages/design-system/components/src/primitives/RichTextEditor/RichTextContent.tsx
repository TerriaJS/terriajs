import { LinkExternalIcon } from "@terria/design-system-icons";
import purify from "dompurify";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement
} from "react";
import { createPortal } from "react-dom";
import { isLinkable } from "./linkAddress";
import {
  isEmbeddable,
  VIDEO_PROVIDERS,
  type VideoProvider
} from "./videoEmbed";
import "../Link/Link.css";

type RichTextContentProps = {
  /** Rich text as HTML, as the editor writes it or an older editor did */
  html: string;
  /** The sites it embeds videos from, as the editor that wrote it does */
  videoProviders?: readonly VideoProvider[];
  className?: string;
};

const ICON = '[data-tds="link-icon"]';

// A link to another site, as against one on this site, or an email or phone
// address
const isOtherSite = (href: string): boolean => {
  const url = new URL(href, window.location.href);
  return (
    ["http:", "https:"].includes(url.protocol) &&
    url.host !== window.location.host
  );
};

// The HTML with nothing that runs, only videos the sites embed, and only
// links the editor would make. A link to another site opens in a new tab,
// with a place for its icon
const contentMarkup = (
  html: string,
  providers: readonly VideoProvider[]
): string => {
  // A server has no document to sanitise in
  if (!purify.isSupported) return "";

  const content = purify.sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "target"],
    RETURN_DOM_FRAGMENT: true
  });
  content.querySelectorAll("iframe").forEach((frame) => {
    if (!isEmbeddable(frame.getAttribute("src"), providers)) frame.remove();
  });
  content.querySelectorAll("a").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === null) return;
    if (!isLinkable(href)) {
      link.removeAttribute("href");
      return;
    }
    if (!isOtherSite(href)) return;

    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
    const icon = document.createElement("span");
    icon.dataset["tds"] = "link-icon";
    icon.setAttribute("aria-hidden", "true");
    link.append(icon);
  });

  const root = document.createElement("div");
  root.append(content);
  return root.innerHTML;
};

/**
 * Rich text, shown as it was written: what the rich text editor writes, or
 * an older editor's HTML. Nothing in it runs, it embeds videos only from the
 * sites the editor does, and it links only where the editor would; a link to
 * another site opens in a new tab, marked with the external link icon
 */
const RichTextContent = ({
  html,
  videoProviders = VIDEO_PROVIDERS,
  className
}: RichTextContentProps): ReactElement => {
  const ref = useRef<HTMLDivElement>(null);
  const markup = useMemo(
    () => contentMarkup(html, videoProviders),
    [html, videoProviders]
  );
  // Where its links' icons go, in the markup as it's shown
  const [icons, setIcons] = useState<Element[]>([]);
  useLayoutEffect(() => {
    setIcons([...(ref.current?.querySelectorAll(ICON) ?? [])]);
  }, [markup]);

  return (
    <>
      <div
        ref={ref}
        className={["tds-flow tds-rich-text", className]
          .filter(Boolean)
          .join(" ")}
        data-tds="rich-text-content"
        // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- Sanitised by contentMarkup, so an older editor's markup shows as it was written
        dangerouslySetInnerHTML={{ __html: markup }}
      />
      {icons.map((icon, index) =>
        createPortal(<LinkExternalIcon />, icon, String(index))
      )}
    </>
  );
};

RichTextContent.displayName = "RichTextContent";

export { RichTextContent };
export type { RichTextContentProps };
