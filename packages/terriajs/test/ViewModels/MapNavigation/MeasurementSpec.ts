import { runInAction } from "mobx";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import CustomDataSource from "terriajs-cesium/Source/DataSources/CustomDataSource";
import PickedFeatures from "../../../lib/Map/PickedFeatures/PickedFeatures";
import MappableMixin from "../../../lib/ModelMixins/MappableMixin";
import TerriaFeature from "../../../lib/Models/Feature/Feature";
import Terria from "../../../lib/Models/Terria";
import {
  Measurement,
  formatArea,
  formatDistance,
  pathDistance
} from "../../../lib/ViewModels/MapNavigation/Measurement";

const at = (longitude: number, latitude: number): Cartesian3 =>
  Ellipsoid.WGS84.cartographicToCartesian(
    Cartographic.fromDegrees(longitude, latitude)
  );

const flindersPeak = at(144.424868, -37.951033);
const buninyong = at(143.926496, -37.652821);

// Corners of a block in Canberra, roughly a rectangle
const block = [
  at(149.121, -35.309),
  at(149.124, -35.311),
  at(149.127, -35.308),
  at(149.124, -35.306)
];

// Points along the front of Parliament House, Canberra
const parliamentHouse = [
  new Cartesian3(-4472821.5616301615, 2674248.078411612, -3666094.813749141),
  new Cartesian3(-4472782.699102473, 2674262.986482508, -3666130.2532728123),
  new Cartesian3(-4472753.492698317, 2674274.3463433487, -3666156.7158062747),
  new Cartesian3(-4472723.915450494, 2674288.96271715, -3666190.6009734552),
  new Cartesian3(-4472684.617701235, 2674304.5195146934, -3666229.3233881197),
  new Cartesian3(-4472628.62862585, 2674320.1352525284, -3666273.2152227913)
];

describe("Measurement", function () {
  let terria: Terria;
  let measurement: Measurement;

  const click = (position: Cartesian3, features: TerriaFeature[] = []) => {
    const pickedFeatures = new PickedFeatures();
    pickedFeatures.pickPosition = position;
    pickedFeatures.features = features;
    runInAction(() => {
      terria.mapInteractionModeStack[0].pickedFeatures = pickedFeatures;
    });
  };

  const clickFirstPoint = () => {
    const drawing = terria.overlays.items[0];
    if (!MappableMixin.isMixedInto(drawing)) {
      throw new Error("Expected the measurement's drawing on the map");
    }
    const [points] = drawing.mapItems as CustomDataSource[];
    click(block[0], [points.entities.values[0] as TerriaFeature]);
  };

  beforeEach(function () {
    terria = new Terria();
    measurement = new Measurement(terria);
  });

  it("listens for clicks on the map while it's measuring", function () {
    measurement.start();
    expect(measurement.active).toBe(true);
    expect(terria.mapInteractionModeStack.length).toEqual(1);

    measurement.stop();
    expect(measurement.active).toBe(false);
    expect(terria.mapInteractionModeStack.length).toEqual(0);
  });

  it("measures the distance along the points clicked on the map", function () {
    measurement.start();
    click(flindersPeak);
    expect(measurement.distanceMetres).toEqual(0);
    click(buninyong);
    expect(formatDistance(measurement.distanceMetres)).toEqual("54.97 km");
  });

  it("forgets the distance when it stops", function () {
    measurement.start();
    click(flindersPeak);
    click(buninyong);
    measurement.stop();
    expect(measurement.distanceMetres).toEqual(0);
  });

  describe("with area", function () {
    beforeEach(function () {
      measurement = new Measurement(terria, { measureArea: true });
    });

    it("measures the area inside the points once the user closes them into a shape", function () {
      measurement.start();
      block.forEach((corner) => click(corner));
      expect(measurement.areaMetresSquared).toEqual(0);

      clickFirstPoint();
      expect(formatArea(measurement.areaMetresSquared)).toEqual(
        "151,348.79 m\u00B2"
      );
    });

    it("measures the shape's perimeter, back to the first point", function () {
      measurement.start();
      block.forEach((corner) => click(corner));
      clickFirstPoint();
      expect(formatDistance(measurement.distanceMetres)).toEqual("1.56 km");
    });

    it("forgets the area when it stops", function () {
      measurement.start();
      block.forEach((corner) => click(corner));
      clickFirstPoint();
      measurement.stop();
      expect(measurement.areaMetresSquared).toEqual(0);
    });
  });

  it("measures no area unless asked to", function () {
    measurement.start();
    block.forEach((corner) => click(corner));
    clickFirstPoint();
    expect(measurement.areaMetresSquared).toEqual(0);
  });

  it("stops when the map's message for it is closed", function () {
    measurement.start();
    terria.mapInteractionModeStack[0].onCancel?.();
    expect(measurement.active).toBe(false);
  });
});

describe("pathDistance", function () {
  it("is zero for fewer than two points", function () {
    expect(pathDistance([])).toEqual(0);
    expect(pathDistance([flindersPeak])).toEqual(0);
  });

  it("measures over the earth's surface, not in a straight line through it", function () {
    // Roughly Auckland to Los Angeles
    const auckland = new Cartesian3(
      -5088454.576893678,
      465233.10329933715,
      -3804299.6786334896
    );
    const losAngeles = new Cartesian3(
      -2503231.890682526,
      -4660863.528418564,
      3551306.84427321
    );
    expect(
      Math.abs(pathDistance([auckland, losAngeles]) - 10476961.667267017)
    ).toBeLessThan(2e-9);
  });

  it("adds up each leg of the path", function () {
    expect(formatDistance(pathDistance(parliamentHouse))).toEqual("272.46 m");
    expect(
      formatDistance(
        pathDistance([
          parliamentHouse[0],
          parliamentHouse[1],
          parliamentHouse[5]
        ])
      )
    ).toEqual("272.45 m");
    expect(formatDistance(pathDistance(parliamentHouse.slice(0, 2)))).toEqual(
      "54.66 m"
    );
  });

  it("matches Geoscience Australia's distance from Flinders Peak to Buninyong", function () {
    expect(formatDistance(pathDistance([flindersPeak, buninyong]))).toEqual(
      "54.97 km"
    );
  });
});

describe("formatDistance", function () {
  it("is empty for no distance", function () {
    expect(formatDistance(0)).toEqual("");
  });

  it("formats distances under a kilometre in metres", function () {
    expect(formatDistance(480)).toEqual("480.00 m");
  });

  it("formats longer distances in kilometres, with thousands separators", function () {
    expect(formatDistance(1280.23)).toEqual("1.28 km");
    expect(formatDistance(123123280.23)).toEqual("123,123.28 km");
  });
});

describe("formatArea", function () {
  it("is empty for no area", function () {
    expect(formatArea(0)).toEqual("");
  });

  it("formats areas under a square kilometre in square metres", function () {
    expect(formatArea(480)).toEqual("480.00 m\u00B2");
  });

  it("formats larger areas in square kilometres, with thousands separators", function () {
    expect(formatArea(2500000)).toEqual("2.50 km\u00B2");
    expect(formatArea(1234567000000)).toEqual("1,234,567.00 km\u00B2");
  });
});
