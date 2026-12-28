import abortEnhancer from "./getAbortEnhancer";

export default abortEnhancer;

//declared by the old types/index.d.ts but never exported at runtime, kept so the published types don't lose it (see plans/flow-to-ts.md)
export declare const getAbortEnhancer: typeof abortEnhancer;

export type {
    AbortMethod,
    AbortsMap,
    AbortAllMethod,
    AbortBatchMethod,
    AbortResult,
    AbortItemMethod,
    CreateOptionsWithAbort,
} from "./types";
