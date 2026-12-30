import type { ReactElement, ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderWithTerria } from "../../test/renderWithTerria";
import {
  CustomComponentsProvider,
  defineCustomComponent,
  useCustomComponentContext
} from "../CustomComponents";
import { Html } from "../Html";
import { markdownToUncleanHtml } from "../markdownToUncleanHtml";

type BadgeProps = { label: string; children?: ReactNode };

const badge = defineCustomComponent({
  name: "badge",
  parse: ({ label = "None" }) => ({ label }),
  component: ({ label, children }: BadgeProps): ReactElement => (
    <mark>
      {label}: {children}
    </mark>
  )
});

const shout = defineCustomComponent({
  ...badge,
  component: ({ label }: BadgeProps) => <mark>{label.toUpperCase()}!</mark>
});

describe("an app's custom components", () => {
  it("shows its component for a tag, with the tag's attributes and contents", async () => {
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[badge]}>
        <Html underLevel={2}>
          {markdownToUncleanHtml(
            'Trees <badge label="New">since **May**</badge> here'
          )}
        </Html>
      </CustomComponentsProvider>
    );

    const mark = screen.getByRole("mark");
    await expect.element(mark).toHaveTextContent("New: since May");
    expect(mark.getByText("May").element().tagName).toBe("STRONG");
  });

  it("takes a tag from the nearest provider, and the rest from further out", async () => {
    const note = defineCustomComponent({
      name: "note",
      parse: () => ({}),
      component: () => <em>Noted</em>
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[badge, note]}>
        <CustomComponentsProvider components={[shout]}>
          <Html underLevel={2}>
            {markdownToUncleanHtml(
              '<p><badge label="new"></badge> <note></note></p>'
            )}
          </Html>
        </CustomComponentsProvider>
      </CustomComponentsProvider>
    );

    await expect.element(screen.getByText("NEW!")).toBeVisible();
    await expect.element(screen.getByText("Noted")).toBeVisible();
  });

  it("gives an attribute as it's written, though it looks like a link's", async () => {
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[badge]}>
        <Html underLevel={2}>
          {markdownToUncleanHtml(
            '<p><badge label="Note:wet" onclick="x()"></badge></p>'
          )}
        </Html>
      </CustomComponentsProvider>
    );
    await expect.element(screen.getByText(/Note:wet/)).toBeVisible();
  });

  it.each(["x-goto", "goTo"])(
    "shows an app's own tag named %s, with its attribute as it's written",
    async (name) => {
      const goTo = defineCustomComponent({
        name,
        parse: ({ href }) => ({ href }),
        component: ({ href }: { href?: string }) => <b>To {href}</b>
      });
      const { screen } = await renderWithTerria(
        <CustomComponentsProvider components={[goTo]}>
          <Html>{`<p><${name} href="place:perth"></${name}></p>`}</Html>
        </CustomComponentsProvider>
      );
      await expect.element(screen.getByText("To place:perth")).toBeVisible();
    }
  );

  it("leaves other tags' attributes as safe as they were", async () => {
    const link = defineCustomComponent({
      name: "goto",
      parse: ({ href }) => ({ href }),
      component: ({ href }: { href?: string }) => <code>{href}</code>
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[link]}>
        <Html underLevel={2}>
          {markdownToUncleanHtml(
            '<p><goto href="x:y"></goto> <a href="javascript:alert(1)">go</a></p>'
          )}
        </Html>
      </CustomComponentsProvider>
    );

    await expect.element(screen.getByText("x:y")).toBeVisible();
    expect(screen.getByRole("link").query()).toBeNull();
  });

  it("gives a tag that's HTML's own only what's safe on it", async () => {
    const link = defineCustomComponent({
      name: "a",
      parse: ({ href = "nowhere" }) => ({ href }),
      component: ({
        href,
        children
      }: {
        href: string;
        children?: ReactNode;
      }) => (
        <code>
          {children} to {href}
        </code>
      )
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[link]}>
        <Html underLevel={2}>
          {markdownToUncleanHtml(
            '<p><a href="mailto:a@b.com">Mail</a> <a href="javascript:alert(1)">Run</a></p>'
          )}
        </Html>
      </CustomComponentsProvider>
    );

    await expect
      .element(screen.getByText("Mail to mailto:a@b.com"))
      .toBeVisible();
    await expect.element(screen.getByText("Run to nowhere")).toBeVisible();
  });

  it("can show an app's own picture, which holds nothing", async () => {
    const picture = defineCustomComponent({
      name: "img",
      parse: ({ src, alt }) => ({ src, alt }),
      component: (props: { src?: string; alt?: string }) => (
        <img {...props} loading="lazy" />
      )
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[picture]}>
        <Html>{'<p><img src="data:," alt="Rivers"></p>'}</Html>
      </CustomComponentsProvider>
    );

    await expect
      .element(screen.getByAltText("Rivers"))
      .toHaveAttribute("loading", "lazy");
  });

  it("lets a component show something else for a tag with nothing in it", async () => {
    const note = defineCustomComponent({
      name: "note",
      parse: () => ({}),
      component: ({ children }: { children?: ReactNode }) => (
        <em>{children ?? "No note"}</em>
      )
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[note]}>
        <Html>{"<p><note></note> <note>Dry</note></p>"}</Html>
      </CustomComponentsProvider>
    );

    await expect.element(screen.getByText("No note")).toBeVisible();
    await expect.element(screen.getByText("Dry")).toBeVisible();
  });

  it("tells a component the level of a heading of its own", async () => {
    const Section = (): ReactElement => (
      <b>Level {useCustomComponentContext().headingLevel}</b>
    );
    const section = defineCustomComponent({
      name: "section-x",
      parse: () => ({}),
      component: Section
    });
    const { screen } = await renderWithTerria(
      <CustomComponentsProvider components={[section]}>
        <Html underLevel={3}>
          {markdownToUncleanHtml("<section-x></section-x>")}
        </Html>
      </CustomComponentsProvider>
    );
    await expect.element(screen.getByText("Level 4")).toBeVisible();
  });
});
