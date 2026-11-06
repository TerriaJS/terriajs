import type { ReactElement } from "react";
import { expect } from "vitest";
import { render } from "vitest-browser-react";

// Every lib/UI component puts its base class on its root, and a className it's
// given after it, so a map can add its own without losing it
export const expectClassNames = async (
  renderWith: (className?: string) => ReactElement,
  baseClass: string
): Promise<void> => {
  const plain = await render(renderWith());
  expect(plain.container.firstElementChild?.classList).toContain(baseClass);
  await plain.unmount();

  const given = await render(renderWith("map-own"));
  const classes = [...(given.container.firstElementChild?.classList ?? [])];
  expect(classes).toContain(baseClass);
  expect(classes.at(-1)).toBe("map-own");
  await given.unmount();
};
