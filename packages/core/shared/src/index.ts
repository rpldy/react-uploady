// @ts-expect-error - invariant ships no types, it's typed below instead of adding @types/invariant as a dependency
import invariantImpl from "invariant";
import throttle from "just-throttle";
import * as logger from "./logger";
import triggerCancellable from "./triggerCancellable";
import triggerUpdater from "./triggerUpdater";
import createBatchItem, { getIsBatchItem } from "./batchItem";
import request, { parseResponseHeaders, XhrPromise } from "./request";

const invariant: (condition: unknown, format?: string, ...args: unknown[]) => asserts condition = invariantImpl;

export {
    //one source for invariant to all other packages
    invariant,

    //one source for throttle to all other packages
    throttle,

    logger,

    triggerCancellable,
    triggerUpdater,
    createBatchItem,
    getIsBatchItem,
    request,
    parseResponseHeaders,
    XhrPromise,
};

export {
    isFunction,
	isPlainObject,
    isSamePropInArrays,
    devFreeze,
    merge,
    getMerge,
    clone,
    pick,
    hasWindow,
    isProduction,
    isPromise,
    scheduleIdleWork,
    isEmpty,
} from "./utils";

export type * from "./types";

export { FILE_STATES, BATCH_STATES } from "./enums";

export type {
    MergeOptions,
    MergeFn,
} from "./utils/merge";
