# 15. A Terria design system

Date: 2026-11-05

## Status

Proposed

## Context

TerriaJS's UI is styled in several ways at once: Sass modules, styled-components, the `lib/Styled` primitives, the `css` prop and global styles. Widgets come from many third-party libraries (react-select, rc-slider, react-datepicker, react-color and others), each with its own look, behaviour and accessibility. There is no shared source for colours, spacing or typography, so the UI drifts from the designs and each new view restyles the same things again.

The designers keep the Terria design in Figma. The code should follow it closely, with accessible components built once and reused in TerriaJS, TerriaMap and other maps.

## Decision

TerriaJS's UI is built on a Terria design system, kept in this repository in `packages/design-system/`:

- `components` (`@terria/design-system`): React components built on [React Aria Components](https://react-spectrum.adobe.com/react-aria/), with their CSS.
- `icons` (`@terria/design-system-icons`): the Terria icons as React components and an SVG sprite.
- `storybook`: the components' stories, for development and design review.

[HeroUI](https://heroui.com), also built on React Aria Components, is the initial inspiration for the components' structure and APIs, to speed up development. How the components look comes from the Terria design in Figma, not from HeroUI.

How it works:

- **Tokens.** Colours, spacing, radii, typography, shadows and motion are CSS custom properties (`--terria-ds-…`) with a light and a dark theme. Their values are generated from Terria's private Figma design file and committed as `tokens.css`. They change when the design changes; contributors don't edit them by hand.
- **Icons** come from the same Figma file, downloaded by a script; the components and sprite are generated from them on build.
- **CSS** is plain CSS in cascade layers, so an app's own CSS, outside any layer, always wins. Components are styled through `data-tds` attributes rather than class names, so they never clash with an app's classes.
- **Dependencies.** React Aria, React Stately and `@internationalized/date` are peer dependencies, so an app has one copy of each. React 18 and 19 are supported.
- **Strings** the components show themselves (such as "Close") are in English, and apps can translate them.
- **Tests.** Each component has behaviour tests and screenshot tests for each state in both themes, run with Vitest in a real browser.
- **Distribution.** The packages aren't published on their own. TerriaJS depends on them and ships them inside its npm package.

How TerriaJS adopts the design system (a new UI alongside the current one, and the rules for it) is a separate decision.

## Alternatives considered

- **shadcn/ui.** Components copied into the project rather than installed, built on Radix or Base UI and styled with Tailwind. Styling through utility classes doesn't fit tokens as CSS custom properties in cascade layers, and TerriaJS doesn't use Tailwind. Copied code is ours to maintain without upstream fixes.
- **Radix Primitives.** Unstyled, accessible primitives. Fewer of the components TerriaJS needs (date and time pickers, calendar, colour picker, tree, number field), and no built-in date, number and calendar internationalisation.
- **Base UI.** Unstyled primitives from the MUI team. A smaller component set than React Aria for what TerriaJS needs, and newer, with less of a track record.
- **React Aria Components** (chosen). The widest set of accessible components for what TerriaJS needs, including date, time, calendar, colour, tree and table with drag and drop. Built-in internationalisation (locales, calendars, number formats, right-to-left) suits TerriaJS's translated UI. Keyboard, pointer and touch behave consistently, and the hooks underneath allow components it doesn't provide.

## Consequences

- New UI work has one set of accessible, tested components and one source of design values, matching Figma.
- Visual changes to a component show up in its screenshot tests, and maintainers can compare a PR's components with its base branch.
- The design system adds a second test runner (Vitest browser mode) next to TerriaJS's Jasmine.
- Token values come only from the design file, so changing them goes through the designers.
- The existing UI isn't affected; it keeps its current styling until it's replaced.
