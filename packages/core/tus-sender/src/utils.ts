import { merge } from "@rpldy/shared";
import { DEFAULT_OPTIONS } from "./defaults";
import type { TusOptions, MandatoryTusOptions } from "./types";

const getMandatoryOptions = (options?: TusOptions | null): MandatoryTusOptions =>
    merge({}, DEFAULT_OPTIONS, options) as MandatoryTusOptions;

export {
    getMandatoryOptions,
};
