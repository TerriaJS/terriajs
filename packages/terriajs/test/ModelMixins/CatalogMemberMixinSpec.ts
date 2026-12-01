import { IReactionDisposer, reaction, runInAction } from "mobx";
import WebMapServiceCatalogItem from "../../lib/Models/Catalog/Ows/WebMapServiceCatalogItem";
import { JsonObject } from "../../lib/Core/Json";
import CommonStrata from "../../lib/Models/Definition/CommonStrata";
import createStratumInstance from "../../lib/Models/Definition/createStratumInstance";
import updateModelFromJson from "../../lib/Models/Definition/updateModelFromJson";
import { isEnum } from "../../lib/Models/SelectableDimensions/SelectableDimensions";
import Terria from "../../lib/Models/Terria";
import EnumDimensionTraits, {
  DimensionOptionTraits
} from "../../lib/Traits/TraitsClasses/DimensionTraits";

describe("CatalogMemberMixin", function () {
  describe(" - infoWithoutSources", function () {
    let terria: Terria;
    let wmsItem: WebMapServiceCatalogItem;

    beforeEach(async function () {
      terria = new Terria({
        baseUrl: "./"
      });
      wmsItem = new WebMapServiceCatalogItem("test", terria);

      runInAction(() => {
        wmsItem.setTrait(
          "definition",
          "url",
          "test/WMS/single_metadata_url.xml"
        );
      });
      await wmsItem.loadMetadata();
    });

    it(" - infoAsObject exists", function () {
      expect(wmsItem.info.length).toBe(6);
      expect(Object.keys(wmsItem.infoAsObject).length).toBe(6);
      expect(wmsItem.infoAsObject.WebMapServiceLayerDescription).toBe(
        "description foo bar baz"
      );
    });

    it(" - info section can contain both content and contentAsObject ", function () {
      wmsItem.info.forEach((i) => {
        // Something a bit funky with i18n strings not yet being transformed
        if (i.name === "models.webMapServiceCatalogItem.dataDescription") {
          expect(i.content).toBeUndefined();
          expect(i.contentAsObject).toBeDefined();
        } else if (i.name === "Web Map Service Layer Description") {
          expect(i.contentAsObject).toBeUndefined();
          expect(i.content).toBeDefined();
        }
      });
    });

    it(" - info and infoWithoutSources can produce different results", function () {
      expect(wmsItem.info.length).toBe(6);
      if (wmsItem._sourceInfoItemNames !== undefined) {
        expect(wmsItem._sourceInfoItemNames.length).toBe(1);
      }
      expect(wmsItem.infoWithoutSources.length).toBe(5);
    });

    it(" - has metadataUrls", function () {
      expect(wmsItem.metadataUrls.length).toBe(1);
      expect(wmsItem.metadataUrls[0].url).toBe("http://examplemetadata.com");
      expect(wmsItem.metadataUrls[0].title).toBeUndefined();
    });

    it(" - can add metadataUrls title", function () {
      runInAction(() => {
        updateModelFromJson(wmsItem, "definition", {
          metadataUrls: [{ title: "Some Title" }]
        });
      });

      expect(wmsItem.metadataUrls.length).toBe(1);
      expect(wmsItem.metadataUrls[0].url).toBe("http://examplemetadata.com");
      expect(wmsItem.metadataUrls[0].title).toBe("Some Title");
    });
  });

  describe(" - AsyncLoaders work as expected", function () {
    let terria: Terria;
    let wmsItem: WebMapServiceCatalogItem;

    beforeEach(function () {
      terria = new Terria({
        baseUrl: "./"
      });
      wmsItem = new WebMapServiceCatalogItem("test", terria);

      runInAction(() => {
        wmsItem.setTrait(
          "definition",
          "url",
          "test/WMS/single_metadata_url.xml"
        );
      });
    });

    it(" - calls loadMetadata and then loadMapItems", async () => {
      const promise = wmsItem.loadMapItems();

      expect(wmsItem.isLoading).toBeTruthy();
      expect(wmsItem.isLoadingMetadata).toBeTruthy();
      expect(wmsItem.isLoadingMapItems).toBeFalsy();

      let dispose: IReactionDisposer | undefined;

      // Wait for isLoadingMapItems to be true -> then check isLoadingMetadata and isLoading
      await new Promise<void>((resolve) => {
        dispose = reaction(
          () => wmsItem.isLoadingMapItems,
          () => {
            if (wmsItem.isLoadingMapItems) {
              expect(wmsItem.isLoading).toBeTruthy();
              expect(wmsItem.isLoadingMetadata).toBeFalsy();
              resolve();
            }
          }
        );
      });

      dispose?.();

      await promise;

      expect(wmsItem.isLoading).toBeFalsy();
      expect(wmsItem.isLoadingMetadata).toBeFalsy();
      expect(wmsItem.isLoadingMapItems).toBeFalsy();
    });

    it(" - modelDimensions", () => {
      wmsItem.setTrait(CommonStrata.definition, "styles", "init-style");
      wmsItem.setTrait(CommonStrata.definition, "layers", "init-layers");
      wmsItem.setTrait(CommonStrata.user, "modelDimensions", [
        createStratumInstance(EnumDimensionTraits, {
          id: "modelDimensions",
          options: [
            createStratumInstance(DimensionOptionTraits, {
              id: "styles-test",
              value: { styles: "test" }
            }),
            createStratumInstance(DimensionOptionTraits, {
              id: "styles-test2",
              value: { styles: "test2" }
            }),
            createStratumInstance(DimensionOptionTraits, {
              id: "layers-test",
              value: { layers: "{{modelDimensions.0.selectedId}}" }
            })
          ]
        })
      ]);

      expect(wmsItem.styles).toBe("init-style");
      expect(wmsItem.layers).toBe("init-layers");

      const result = wmsItem.selectableDimensions.find(
        (dim) => dim.id === "modelDimensions"
      );

      expect(result).toBeDefined();
      expect(result?.type === undefined);

      const modelDimension = result;

      if (!modelDimension || !isEnum(modelDimension))
        throw "Couldn't find modelDimensions";

      modelDimension?.setDimensionValue(CommonStrata.user, "styles-test");

      expect(wmsItem.styles).toBe("test");
      expect(wmsItem.layers).toBe("init-layers");

      modelDimension.setDimensionValue(CommonStrata.user, "styles-test2");

      expect(wmsItem.styles).toBe("test2");
      expect(wmsItem.layers).toBe("init-layers");

      modelDimension.setDimensionValue(CommonStrata.user, "layers-test");

      expect(wmsItem.styles).toBe("test2");
      expect(wmsItem.layers).toBe("layers-test");
    });

    describe(" - modelDimensions selectedId", () => {
      const selectedId = () => {
        const dimension = wmsItem.selectableDimensions.find(
          (dim) => dim.id === "draping"
        );
        if (!dimension || !isEnum(dimension)) throw "Couldn't find draping";
        return dimension.selectedId;
      };

      beforeEach(() => {
        wmsItem.setTrait(CommonStrata.definition, "styles", "flat");
        wmsItem.setTrait(CommonStrata.definition, "modelDimensions", [
          createStratumInstance(EnumDimensionTraits, {
            id: "draping",
            selectedId: "no",
            options: [
              createStratumInstance(DimensionOptionTraits, {
                id: "yes",
                value: { styles: "draped" }
              }),
              createStratumInstance(DimensionOptionTraits, {
                id: "no",
                value: { styles: "flat" }
              })
            ]
          })
        ]);
      });

      it("shows the option the model's traits match when set without the dropdown", () => {
        wmsItem.setTrait(CommonStrata.user, "styles", "draped");
        expect(selectedId()).toBe("yes");
      });

      it("keeps the stored selection while the model matches it", () => {
        expect(selectedId()).toBe("no");
      });

      it("keeps the stored selection when no option matches the model", () => {
        wmsItem.setTrait(CommonStrata.user, "styles", "other");
        expect(selectedId()).toBe("no");
      });

      const setDraping = (
        selected: string,
        options: { id: string; value?: JsonObject }[]
      ) =>
        wmsItem.setTrait(CommonStrata.definition, "modelDimensions", [
          createStratumInstance(EnumDimensionTraits, {
            id: "draping",
            selectedId: selected,
            options: options.map((option) =>
              createStratumInstance(DimensionOptionTraits, option)
            )
          })
        ]);

      it("keeps a stored selection with nested values when a sibling matches", () => {
        setDraping("winter", [
          { id: "normal", value: { styles: "flat" } },
          {
            id: "winter",
            value: { styles: "flat", parameters: { season: "winter" } }
          }
        ]);
        wmsItem.setTrait(CommonStrata.user, "parameters", { season: "winter" });
        expect(selectedId()).toBe("winter");
      });

      it("keeps a stored selection that has no value when a sibling matches", () => {
        setDraping("none", [
          { id: "none" },
          { id: "flat", value: { styles: "flat" } }
        ]);
        expect(selectedId()).toBe("none");
      });

      it("keeps a stored selection whose template refers to its own trait", () => {
        wmsItem.setTrait(CommonStrata.definition, "layers", "base");
        setDraping("extra", [
          { id: "plain", value: { styles: "flat" } },
          { id: "extra", value: { styles: "flat", layers: "{{layers}},extra" } }
        ]);
        wmsItem.setTrait(CommonStrata.user, "layers", "base,extra");
        expect(selectedId()).toBe("extra");
      });
    });
  });
});
