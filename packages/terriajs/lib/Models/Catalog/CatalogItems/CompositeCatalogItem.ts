import { BlobReader, BlobWriter, ZipWriter } from "@zip.js/zip.js";
import i18next from "i18next";
import { action, autorun, computed, runInAction, makeObservable } from "mobx";
import DeveloperError from "terriajs-cesium/Source/Core/DeveloperError";
import filterOutUndefined from "../../../Core/filterOutUndefined";
import isDefined from "../../../Core/isDefined";
import loadBlob from "../../../Core/loadBlob";
import Result from "../../../Core/Result";
import TerriaError from "../../../Core/TerriaError";
import CatalogMemberMixin from "../../../ModelMixins/CatalogMemberMixin";
import ExportableMixin, {
  ExportData
} from "../../../ModelMixins/ExportableMixin";
import MappableMixin, { MapItem } from "../../../ModelMixins/MappableMixin";
import ModelReference from "../../../Traits/ModelReference";
import proxyCatalogItemUrl from "../proxyCatalogItemUrl";
import CompositeCatalogItemTraits from "../../../Traits/TraitsClasses/CompositeCatalogItemTraits";
import CommonStrata from "../../Definition/CommonStrata";
import CreateModel from "../../Definition/CreateModel";
import { ModelConstructorParameters } from "../../Definition/Model";
import { BaseModel } from "../../Definition/Model";

type ExportFile = { name: string; file: Blob };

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

  protected get _canExportData() {
    return this.exportableMembers.length > 0;
  }

  /**
   * Each member exports itself. One member's export is the composite's;
   * otherwise its GeoJSON exports become one feature collection, zipped with
   * the members' other files.
   */
  protected async _exportData(): Promise<ExportData | undefined> {
    const members = this.exportableMembers;
    if (members.length === 1) return members[0].exportData();

    const baseName = fileName(this.name || this.uniqueId || "data").replace(
      /\.geojson$/i,
      ""
    );
    const exports = filterOutUndefined(
      await Promise.all(members.map(exportFileOf))
    );

    const featureCollections: FeatureCollection[] = [];
    const files: ExportFile[] = [];
    for (const exported of exports) {
      const featureCollection = await featureCollectionIn(exported);
      if (featureCollection) featureCollections.push(featureCollection);
      else files.push(exported);
    }
    if (featureCollections.length > 0) {
      files.unshift({
        name: `${baseName}.geojson`,
        file: mergedGeoJson(featureCollections)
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
 * A member's file, named for the zip. A member that exports a link is
 * fetched through the proxy, as it would be to show it. A member that fails
 * fails the export, naming that member.
 */
async function exportFileOf(
  member: ExportableMixin.Instance
): Promise<ExportFile | undefined> {
  try {
    const data = await member.exportData();
    if (typeof data === "string") {
      return {
        name: fileName(nameOf(member, "data")) + extensionOf(data),
        file: await loadBlob(proxyCatalogItemUrl(member, data))
      };
    }
    return data ? { name: fileName(data.name), file: data.file } : undefined;
  } catch (error) {
    throw TerriaError.from(error, {
      title: i18next.t(($) => $.models.composite.exportFailedTitle),
      message: i18next.t(($) => $.models.composite.exportFailedMessage, {
        name: nameOf(member, "a layer")
      })
    });
  }
}

type FeatureCollection = { type: "FeatureCollection"; features: unknown[] };

/** The feature collection in a GeoJSON export, if that's what it is. */
async function featureCollectionIn({ name, file }: ExportFile) {
  if (!/\.(geo)?json$/i.test(name)) return undefined;
  try {
    const json = JSON.parse(await file.text());
    return json?.type === "FeatureCollection" && Array.isArray(json.features)
      ? (json as FeatureCollection)
      : undefined;
  } catch {
    return undefined;
  }
}

/** Two members can read the same features, so each is written once. */
function mergedGeoJson(featureCollections: FeatureCollection[]) {
  const seen = new Set<string>();
  const features = featureCollections
    .flatMap((collection) => collection.features)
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
