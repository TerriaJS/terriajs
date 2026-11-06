import type Terria from "../../../Models/Terria";
import { Measurement } from "../../../ViewModels/MapNavigation/Measurement";

const measurements = new WeakMap<Terria, Measurement>();

/** The new UI's measurement for a map, shared by its toggle and its readout */
export const measurementFor = (terria: Terria): Measurement => {
  const existing = measurements.get(terria);
  if (existing) {
    return existing;
  }
  const measurement = new Measurement(terria);
  measurements.set(terria, measurement);
  return measurement;
};
