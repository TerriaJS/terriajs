import DOMPurify, { type UponSanitizeAttributeHookEvent } from "dompurify";
import { createElement, Fragment, type ReactNode } from "react";
import { UnderHeading, type CustomComponents } from "./CustomComponents";

// Its own instance, so what it lets through leaves DOMPurify's other users alone.
// Made when it's first needed, as a server that imports this has no window
let instance: ReturnType<typeof DOMPurify> | undefined;
const getPurify = () => (instance ??= DOMPurify(window));

// What would restyle the page around it, could pass for the map's own form, or
// links from a picture, which would open in place of the map. And menuitem,
// which React throws at when there's anything in it
const FORBIDDEN_TAGS = [
  "area",
  "menuitem",
  "style",
  "form",
  "input",
  "textarea",
  "select",
  "button"
];

// What can be pressed, which a button or a link can't hold
const INTERACTIVE_TAGS = ["a", "audio", "details", "summary", "video"];

const isEventHandler = (attribute: string): boolean => /^on/i.test(attribute);

// Whether HTML has the tag itself, rather than it being one of our own
const isHtmlTag = (name: string): boolean =>
  !name.includes("-") &&
  !(document.createElement(name) instanceof HTMLUnknownElement);

// Keeps every attribute of our own tags as it's written: only their components
// get them, and DOMPurify drops one that reads like a URL, as `Note: wet` does
const keepAttributesOf =
  (components: CustomComponents) =>
  ({ localName }: Element, attribute: UponSanitizeAttributeHookEvent): void => {
    if (components.has(localName) && !isHtmlTag(localName)) {
      attribute.forceKeepAttr = true;
    }
  };

// Gives an element the attributes of another, and no others, as they're
// written: React would want its own names and values for them
const copyAttributes =
  (from: Element) =>
  (to: Element | null): void => {
    if (!to) return;

    [...to.attributes]
      .filter(({ name }) => !from.hasAttribute(name))
      .forEach(({ name }) => to.removeAttribute(name));
    [...from.attributes].forEach(({ name, value }) =>
      to.setAttribute(name, value)
    );
  };

const HEADINGS = "h1, h2, h3, h4, h5, h6";

const headingLevel = (heading: Element): number =>
  Number(heading.localName.slice(1));

// The same heading at another level, or the last, 6
const setLevel = (heading: Element, level: number): void => {
  const nested = document.createElement(`h${Math.min(6, level)}`);
  copyAttributes(heading)(nested);
  nested.append(...heading.childNodes);
  heading.replaceWith(nested);
};

// How many of `headed` an element is in, itself included
const depthOf = (element: Element | null, headed: string): number =>
  element
    ? 1 + depthOf(element.parentElement?.closest(headed) ?? null, headed)
    : 0;

// Moves the headings down to nest under one of `underLevel`, keeping their order
// to each other. Those in a `headed` element, which has a heading of its own,
// go under that one instead
const nestHeadings = (
  content: DocumentFragment,
  underLevel: number,
  headed: string
): void => {
  const headingsIn = new Map<Element | null, Element[]>();
  content.querySelectorAll(HEADINGS).forEach((heading) => {
    const within = heading.parentElement?.closest(headed) ?? null;
    const others = headingsIn.get(within);
    if (others) others.push(heading);
    else headingsIn.set(within, [heading]);
  });

  headingsIn.forEach((headings, within) => {
    const top = underLevel + depthOf(within, headed) + 1;
    const shift = top - Math.min(...headings.map(headingLevel));
    headings.forEach((heading) =>
      setLevel(heading, headingLevel(heading) + shift)
    );
  });
};

// A selector for the components with a heading of their own, or for nothing
const headedSelector = (components: CustomComponents): string =>
  `:is(${[...components.values()]
    .filter(({ hasHeading }) => hasHeading)
    .map(({ name }) => CSS.escape(name))
    .join()})`;

// React warns of the space between a table's rows and cells, which shows nothing
const isTableSpace = (node: Node): boolean =>
  !node.textContent?.trim() &&
  node instanceof Text &&
  Boolean(node.parentElement?.matches("table, thead, tbody, tfoot, tr"));

// Only for what's been cleaned: it shows anything it's given
const domToReact = (parent: Node, components: CustomComponents): ReactNode[] =>
  [...parent.childNodes].map((node, index) => {
    if (isTableSpace(node)) return null;
    if (!(node instanceof Element)) return node.textContent;

    const children = domToReact(node, components);
    const custom = components.get(node.localName);
    if (!custom) {
      return createElement(
        node.localName,
        { key: index, ref: copyAttributes(node) },
        ...children
      );
    }

    const attributes = Object.fromEntries(
      [...node.attributes].map(({ name, value }) => [name, value])
    );
    const around = custom.hasHeading ? UnderHeading : Fragment;
    // None rather than empty: a picture, for one, can't be given any
    const contents =
      children.length > 0
        ? createElement(around, null, ...children)
        : undefined;
    return createElement(
      Fragment,
      { key: index },
      custom.render(attributes, contents)
    );
  });

type HtmlToReactOptions = {
  /** Tags to show a component for */
  components: CustomComponents;
  /** The level of the heading it's under, which its own move down to nest under */
  underLevel: number;
  /** Attributes to keep that are otherwise dropped, such as `target` */
  allowAttributes: readonly string[];
  /** Whether it can hold what can be pressed. If not, that's only its text */
  isInteractive?: boolean;
};

/**
 * React elements for HTML from anyone. What isn't safe to show is always left
 * out. Shown with `Html`, which knows the app's custom components
 */
export const htmlToReact = (
  html: string,
  {
    components,
    underLevel,
    allowAttributes,
    isInteractive = true
  }: HtmlToReactOptions
): ReactNode[] => {
  const purify = getPurify();
  const keepAttributes = keepAttributesOf(components);
  purify.addHook("uponSanitizeAttribute", keepAttributes);
  try {
    const content = purify.sanitize(html, {
      ADD_TAGS: [...components.keys()],
      FORBID_TAGS: isInteractive
        ? FORBIDDEN_TAGS
        : [...FORBIDDEN_TAGS, ...INTERACTIVE_TAGS],
      // Else the keyboard would stop at it inside the button or link
      FORBID_ATTR: isInteractive ? [] : ["tabindex"],
      ADD_ATTR: allowAttributes.filter((name) => !isEventHandler(name)),
      RETURN_DOM_FRAGMENT: true
    });
    nestHeadings(content, underLevel, headedSelector(components));
    return domToReact(content, components);
  } finally {
    purify.removeHook("uponSanitizeAttribute", keepAttributes);
  }
};
