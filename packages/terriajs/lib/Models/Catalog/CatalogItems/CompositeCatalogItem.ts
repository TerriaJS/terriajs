import { BlobReader, BlobWriter, ZipWriter } from "@zip.js/zip.js";
import i18next from "i18next";
import { action, autorun, computed, runInAction, makeObservable } from "mobx";
import DeveloperError from "terriajs-cesium/Source/Core/DeveloperError";
import filterOutUndefined from "../../../Core/filterOutUndefined";
import isDefined from "../../../Core/isDefined";
import loadBlob from "../../../Core/loadBlob";
import Result from "../../../Core/Result";
import CatalogMemberMixin from "../../../ModelMixins/CatalogMemberMixin";
import ExportableMixin, {
  ExportData
} from "../../../ModelMixins/ExportableMixin";
import GeoJsonMixin, {
  FEATURE_ID_PROP
} from "../../../ModelMixins/GeojsonMixin";
import MappableMixin, { MapItem } from "../../../ModelMixins/MappableMixin";
import ModelReference from "../../../Traits/ModelReference";
import proxyCatalogItemUrl from "../proxyCatalogItemUrl";
import CompositeCatalogItemTraits from "../../../Traits/TraitsClasses/CompositeCatalogItemTraits";
import CommonStrata from "../../Definition/CommonStrata";
import CreateModel from "../../Definition/CreateModel";
import { ModelConstructorParameters } from "../../Definition/Model";
import { BaseModel } from "../../Definition/Model";

/** `CogCatalogItem.type`. */
const GEOTIFF_TYPE = "cog";
type GeoTiffMember = BaseModel & { url: string };

export default class CompositeCatalogItem extends ExportableMixin(
  MappableMixin(CatalogMemberMixin(CreateModel(CompositeCatalogItemTraits)))
) {
  static readonly type = "composite";

  private _visibilityDisposer = autorun(() => {
    this.syncVisibilityToMembers();
  });

  constructor(...args: ModelConstructorParameters) {
    super(...args);
    makeObservable(this);
  }

  get type() {
    return CompositeCatalogItem.type;
  }

  get typeName() {
    return i18next.t(($) => $.models.composite.name);
  }

  @computed
  get memberModels(): ReadonlyArray<BaseModel> {
    const members = this.members;
    if (members === undefined) {
      return [];
    }

    return filterOutUndefined(
      members.map((id) =>
        ModelReference.isRemoved(id)
          ? undefined
          : this.terria.getModelById(BaseModel, id)
      )
    );
  }

  protected async forceLoadMetadata(): Promise<void> {
    const members = this.memberModels.filter(CatalogMemberMixin.isMixedInto);
    // Avoid calling loadX functions in a computed context
    await Promise.resolve();
    Result.combine(
      await Promise.all(
        members.map(async (model) => await model.loadMetadata())
      ),
      "Failed to load composite catalog items metadata"
    ).throwIfError();
  }

  async forceLoadMapItems(): Promise<void> {
    const members = this.memberModels.filter(MappableMixin.isMixedInto);
    // Avoid calling loadX functions in a computed context
    await Promise.resolve();
    Result.combine(
      await Promise.all(members.map((model) => model.loadMapItems())),
      "Failed to load composite catalog items mapItems"
    ).throwIfError();
  }

  syncVisibilityToMembers() {
    const { show } = this;
    this.memberModels.forEach((model) => {
      runInAction(() => {
        model.setTrait(CommonStrata.underride, "show", show);
      });
    });
  }

  @computed get mapItems() {
    const result: MapItem[] = [];
    this.memberModels.filter(MappableMixin.isMixedInto).forEach((model) => {
      result.push(...model.mapItems);
    });
    return result;
  }

  @computed
  private get exportableMembers(): ExportableMixin.Instance[] {
    return this.memberModels.filter(
      (model): model is ExportableMixin.Instance =>
        ExportableMixin.isMixedInto(model) && model.canExportData
    );
  }

  @computed
  private get geoJsonMembers(): GeoJsonMixin.Instance[] {
    return this.exportableMembers.filter(
      (model): model is GeoJsonMixin.Instance =>
        GeoJsonMixin.isMixedInto(model) && isDefined(model.readyData)
    );
  }

  /**
   * Imagery members whose file is a GeoTIFF that can be downloaded as it is.
   * Matched by type name rather than by importing `CogCatalogItem`, whose
   * GeoTIFF dependencies would come along into every build that includes
   * composites.
   */
  @computed
  private get geoTiffMembers(): GeoTiffMember[] {
    return this.memberModels.filter(
      (model): model is GeoTiffMember =>
        model.type === GEOTIFF_TYPE &&
        typeof (model as Partial<GeoTiffMember>).url === "string"
    );
  }

  protected get _canExportData() {
    return this.exportableMembers.length > 0 || this.geoTiffMembers.length > 0;
  }

  /**
   * One file when the composite has one thing to export, otherwise a zip of:
   * its GeoJSON members as one feature collection, each other exportable
   * member's own export, and each GeoTIFF member's file.
   */
  protected async _exportData(): Promise<ExportData | undefined> {
    const geoJsonMembers = this.geoJsonMembers;
    const otherMembers = this.exportableMembers.filter(
      (member) => !geoJsonMembers.includes(member as GeoJsonMixin.Instance)
    );
    const geoTiffMembers = this.geoTiffMembers;
    const baseName = fileName(this.name || this.uniqueId || "data").replace(
      /\.geojson$/i,
      ""
    );

    if (
      geoJsonMembers.length === 0 &&
      geoTiffMembers.length === 0 &&
      otherMembers.length === 1
    ) {
      return otherMembers[0].exportData();
    }

    const files: { name: string; file: Blob }[] = [];
    if (geoJsonMembers.length > 0) {
      files.push({
        name: `${baseName}.geojson`,
        file: mergedGeoJson(geoJsonMembers)
      });
    }
    for (const member of otherMembers) {
      const data = await member.exportData();
      if (typeof data === "string") {
        files.push({
          name: fileName(nameOf(member, "data")) + extensionOf(data),
          file: await loadBlob(data)
        });
      } else if (data) {
        files.push({ name: fileName(data.name), file: data.file });
      }
    }
    for (const member of geoTiffMembers) {
      const name = fileName(nameOf(member, "image"));
      files.push({
        name: /\.tiff?$/i.test(name) ? name : `${name}.tif`,
        file: await loadBlob(proxyCatalogItemUrl(member, member.url))
      });
    }

    if (files.length === 1) return files[0];
    return { name: `${baseName}.zip`, file: await zip(files) };
  }

  @action
  add(stratumId: string, member: BaseModel) {
    if (member.uniqueId === undefined) {
      throw new DeveloperError(
        "A model without a `uniqueId` cannot be added to a composite."
      );
    }

    if (!isDefined(this.terria.getModelById(BaseModel, member.uniqueId))) {
      this.terria.addModel(member);
    }

    const members = this.getTrait(stratumId, "members");
    if (isDefined(members)) {
      members.push(member.uniqueId);
    } else {
      this.setTrait(stratumId, "members", [member.uniqueId]);
    }
  }

  dispose() {
    super.dispose();
    this._visibilityDisposer();
  }
}

function nameOf(model: BaseModel, fallback: string) {
  return (
    (CatalogMemberMixin.isMixedInto(model) ? model.name : undefined) ||
    model.uniqueId ||
    fallback
  );
}

/** The extension of a URL's last path segment, with its dot, or "". */
function extensionOf(url: string) {
  const path = new URL(url, window.location.href).pathname;
  return /\.[a-z0-9]+$/i.exec(path)?.[0] ?? "";
}

/** A name that is safe as one entry in a zip and as a downloaded file. */
function fileName(name: string) {
  return name.replace(/[\\/:*?"<>|]/g, "-").trim();
}

/**
 * Each member numbers its own features in FEATURE_ID_PROP, which means nothing
 * once they are merged. Two members can read the same features, so each is
 * written once.
 */
function mergedGeoJson(members: GeoJsonMixin.Instance[]) {
  const seen = new Set<string>();
  const features = members
    .flatMap((member) => member.readyData?.features ?? [])
    .map((feature) => {
      const { [FEATURE_ID_PROP]: _memberIndex, ...properties } =
        feature.properties ?? {};
      return { ...feature, properties };
    })
    .filter((feature) => {
      const key = JSON.stringify(feature);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return new Blob([JSON.stringify({ type: "FeatureCollection", features })]);
}

/** Two entries of one name would overwrite each other, so later ones are numbered. */
async function zip(files: { name: string; file: Blob }[]) {
  const writer = new ZipWriter(new BlobWriter("application/zip"));
  const used = new Set<string>();
  for (const { name, file } of files) {
    let entry = name;
    for (let n = 2; used.has(entry.toLowerCase()); n++) {
      entry = name.replace(/(\.[^.]*)?$/, (ext) => ` (${n})${ext}`);
    }
    used.add(entry.toLowerCase());
    await writer.add(entry, new BlobReader(file));
  }
  return writer.close();
}
