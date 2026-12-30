import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { ConfigStrata } from "../../../../Models/Config/TerriaConfig";
import { createTerria } from "../../../test/terria";
import { brandingHtml } from "../branding.model";

const terriaBrandedWith = (brandBarElements: string[]) => {
  const { terria } = createTerria();
  runInAction(() =>
    terria.configParameters.update(ConfigStrata.definition, {
      brandBarElements
    })
  );
  return terria;
};

describe("brandingHtml", () => {
  it("is Terria's logo, with the app's version, when the config has none", () => {
    const [logo, ...others] = brandingHtml(createTerria().terria, "8.1.0");

    expect(logo).toContain("images/terria_logo.png");
    expect(logo).toContain('title="Version: 8.1.0"');
    expect(others).toEqual([]);
  });

  it("is the config's elements in its order, without the empty ones", () => {
    const terria = terriaBrandedWith(["<b>One</b>", "", "<b>Two</b>"]);
    expect(brandingHtml(terria)).toEqual(["<b>One</b>", "<b>Two</b>"]);
  });

  it("is nothing when the config empties it", () => {
    expect(brandingHtml(terriaBrandedWith([]))).toEqual([]);
  });

  it("fills in the version wherever an element asks for it", () => {
    const terria = terriaBrandedWith(["{{version}} and {{ version }}"]);

    expect(brandingHtml(terria, "2.0")).toEqual(["2.0 and 2.0"]);
    expect(brandingHtml(terria)).toEqual(["Unknown and Unknown"]);
  });
});
