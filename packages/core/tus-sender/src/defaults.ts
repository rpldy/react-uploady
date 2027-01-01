import { devFreeze } from "@rpldy/shared";
import { CHUNKED_DEFAULT_OPTIONS } from "@rpldy/chunked-sender";
import type { MandatoryTusOptions } from "./types";

export const DEFAULT_OPTIONS: MandatoryTusOptions = devFreeze({
	...CHUNKED_DEFAULT_OPTIONS,
    featureDetection: false,
	featureDetectionUrl: null,
    version: "1.0.0",
	resume: true,
	overrideMethod: false,
    deferLength: false,
	sendDataOnCreate: false,
    storagePrefix: "__rpldy-tus__",
    lockedRetryDelay: 2000,
	forgetOnSuccess: false,
	ignoreModifiedDateInStorage: false,
});
