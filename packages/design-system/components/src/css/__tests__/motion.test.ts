// import.meta.glob and ?raw imports come from Vite, which runs the tests
/// <reference types="vite/client" />
import postcss, {
  AtRule,
  Declaration,
  type Container,
  type Document,
  type Node
} from "postcss";
import { expect, it } from "vitest";
import tokens from "../tokens.css?raw";

// Motion is written as the motion tokens, so no timing exists that they
// don't hold. Only loops (infinite animations, and the --_*-loop properties
// that time them) keep their own
const sources = import.meta.glob(
  ["../../**/*.css", "!../../**/tokens.css", "!../../**/reset.css"],
  { query: "?raw", import: "default", eager: true }
);

// A time other than none at all, or a curve other than linear
const TIME = /(?<![-\w.])(?!0m?s\b)\d*\.?\d+m?s\b/;
const CURVE =
  /cubic-bezier\(|steps\(|(?<![-\w])ease(?:-in|-out|-in-out)?(?![-\w])/;

const declarations = (css: string): string[] =>
  css
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .split(/[;{}]/)
    .map((declaration) => declaration.replaceAll(/\s+/g, " ").trim());

const isLoop = (declaration: string): boolean =>
  declaration.includes("infinite") || /^--_[\w-]+-loop:/.test(declaration);

it("reads the motion tokens", () => {
  expect(tokens).toContain("--terria-ds-duration-150: 150ms;");
  expect(tokens).toContain("--terria-ds-ease-out: cubic-bezier(0, 0, 0.2, 1);");
});

// The reset leaves the design system's own motion alone under reduced
// motion, so each rule that animates says what reduced motion does to it, in
// a prefers-reduced-motion query nested in it or in a rule around it (a
// separate top-level query can lose to the animating rule's specificity), or
// by timing it with a custom property such a query sets. Scroll-driven
// animations follow the person's own scrolling, so need none
const isReducedQuery = (node: Node): boolean =>
  node instanceof AtRule &&
  node.name === "media" &&
  node.params.includes("prefers-reduced-motion");

// Inside @supports (animation-timeline: …), or beside an animation-timeline
const isScrollDriven = (node: Node): boolean =>
  (node instanceof AtRule && node.params.includes("animation-timeline")) ||
  (node instanceof Declaration && node.prop.startsWith("animation-timeline"));

const undecidedMotion = (source: string): string[] => {
  const root = postcss.parse(source);
  const reducedProperties: string[] = [];
  root.walkAtRules("media", (query) => {
    if (!isReducedQuery(query)) return;
    query.walkDecls(/^--/, ({ prop }) => {
      reducedProperties.push(prop);
    });
  });

  const decided = (declaration: Declaration): boolean => {
    for (
      let node: Container | Document | undefined = declaration.parent;
      node;
      node = node.parent
    ) {
      if (isReducedQuery(node) || isScrollDriven(node)) return true;
      // Only a rule's own children: a query beside rules in a @layer or the
      // file may target any of them
      if (node.type !== "rule") continue;
      const children: readonly Node[] = node.nodes ?? [];
      if (children.some((child) => isReducedQuery(child))) return true;
      if (children.some((child) => isScrollDriven(child))) return true;
    }
    return reducedProperties.some((property) =>
      declaration.value.includes(`var(${property})`)
    );
  };

  const undecided: string[] = [];
  root.walkDecls(
    /^(animation|transition)(-name|-duration)?$/,
    (declaration) => {
      if (/^(none|0m?s)$/.test(declaration.value.trim())) return;
      if (!decided(declaration)) {
        undecided.push(
          `${String(declaration.source?.start?.line)}: ${declaration.prop}`
        );
      }
    }
  );
  return undecided;
};

// Stories' own demo styles aren't the design system's
it.each(
  Object.entries(sources).filter(([path]) => !path.includes(".stories."))
)("%s decides what reduced motion does to its motion", (_, source) => {
  expect(undecidedMotion(source)).toEqual([]);
});

it.each(Object.entries(sources))(
  "%s writes motion as its tokens",
  (_, source) => {
    expect(
      declarations(source).filter(
        (declaration) =>
          !isLoop(declaration) &&
          (TIME.test(declaration) || CURVE.test(declaration))
      )
    ).toEqual([]);
  }
);
