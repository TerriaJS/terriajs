import i18next from "i18next";
import { action, autorun, computed, runInAction, makeObservable } from "mobx";
import DeveloperError from "terriajs-cesium/Source/Core/DeveloperError";
import filterOutUndefined from "../../../Core/filterOutUndefined";
import isDefined from "../../../Core/isDefined";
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
import CompositeCatalogItemTraits from "../../../Traits/TraitsClasses/CompositeCatalogItemTraits";
import CommonStrata from "../../Definition/CommonStrata";
import CreateModel from "../../Definition/CreateModel";
import { ModelConstructorParameters } from "../../Definition/Model";
import { BaseModel } from "../../Definition/Model";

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
   * A composite exports its GeoJSON members as one feature collection, or its
   * one exportable member when it has no GeoJSON.
   */
  protected get _canExportData() {
    return (
      this.geoJsonMembers.length > 0 || this.exportableMembers.length === 1
    );
  }

  protected async _exportData(): Promise<ExportData | undefined> {
    const geoJsonMembers = this.geoJsonMembers;
    if (geoJsonMembers.length === 0) {
      return this.exportableMembers[0]?.exportData();
    }

    // Each member numbers its own features in FEATURE_ID_PROP, which means
    // nothing once they are merged. Two members can read the same features,
    // so each is written once.
    const seen = new Set<string>();
    const features = geoJsonMembers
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

    const name = this.name || this.uniqueId || "data";
    return {
      name: name.toLowerCase().endsWith(".geojson") ? name : `${name}.geojson`,
      file: new Blob([JSON.stringify({ type: "FeatureCollection", features })])
    };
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
