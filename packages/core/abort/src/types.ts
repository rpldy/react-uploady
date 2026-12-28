import type { RawCreateOptions } from "@rpldy/raw-uploader";
import type { Batch, BatchItem, UploadData,  } from "@rpldy/shared";

export type FinalizeRequestMethod = (id: string, data: UploadData) => void;

export type AbortMethod = () => boolean;

export type AbortsMap = { [key: string]: AbortMethod };

export type ItemsQueue = { [key: string]: string[] };

export type AbortResult = { isFast: boolean };

export type AbortBatchMethod = (
    batch: Batch,
    batchOptions: RawCreateOptions,
    aborts: AbortsMap,
    queue: ItemsQueue,
    finalizeItem: FinalizeRequestMethod,
    options: RawCreateOptions,
) => AbortResult;

export type AbortAllMethod = (
    items: { [key: string]: BatchItem },
    aborts: AbortsMap,
    queue: ItemsQueue,
    finalizeItem: FinalizeRequestMethod,
    options: RawCreateOptions,
) => AbortResult;

export type AbortItemMethod = (
    id: string,
    items: { [key: string]: BatchItem },
    aborts: AbortsMap,
    finalizeItem: FinalizeRequestMethod,
) => boolean;

export type AbortMethodsOptions = {
    abortAll?: AbortAllMethod;
    abortBatch?: AbortBatchMethod;
    abortItem?: AbortItemMethod;
};

export type CreateOptionsWithAbort = RawCreateOptions & AbortMethodsOptions;
