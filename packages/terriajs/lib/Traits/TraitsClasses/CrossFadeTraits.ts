import primitiveTrait from "../Decorators/primitiveTrait";
import ModelTraits from "../ModelTraits";

export default class CrossFadeTraits extends ModelTraits {
  @primitiveTrait({
    type: "boolean",
    name: "Enabled",
    description:
      "When the time changes, keep showing the previous time step until the new one has loaded, then fade between them."
  })
  enabled: boolean = true;

  @primitiveTrait({
    type: "number",
    name: "Duration",
    description: "How long the fade takes, in milliseconds."
  })
  duration: number = 250;

  @primitiveTrait({
    type: "number",
    name: "Timeout",
    description:
      "The longest time, in milliseconds, to wait for the new time step to load before fading to it anyway."
  })
  timeout: number = 1500;
}
