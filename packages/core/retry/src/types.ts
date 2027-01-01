import type { BatchItem, UploadOptions } from "@rpldy/shared";

export type State = {
    batchIdsMap: {
        [batchId: string]: string[]
    },
    failed: {
        [itemId: string]: BatchItem
    },
};

export type RetryState = {
    updateState: (updater: (state: State) => void) => void,
    getState: () => State,
};

export type BatchRetryMethod = (batchId: string, options?: UploadOptions) => boolean;

//the name the hand-written .d.ts exported
export type RetryBatchMethod = BatchRetryMethod;

export type RetryMethod = (itemId?: string, options?: UploadOptions) => boolean;
