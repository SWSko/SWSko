/** Jedinečné označenie buildu (mimo changelog.ts, aby sa celý zoznam zmien neposielal každému). */
export const BUILD_ID: string = typeof __SWS_BUILD_ID__ === "string" ? __SWS_BUILD_ID__ : "dev";
