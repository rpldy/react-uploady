import type { Batch, BatchItem, Cancellable, UploadData, UploadOptions } from "@rpldy/shared";
import type { TriggerMethod } from "@rpldy/life-events";
import type { AbortsMap } from "@rpldy/abort";
import type { ItemsSender, UploaderCreateOptions } from "../types";

export type BatchData = {
    batch: Batch;
    batchOptions: UploaderCreateOptions;
    itemBatchOptions: { [key: string]: UploaderCreateOptions };
    finishedCounter: number;
};

export type State = {
    itemQueue: { [key: string]: string[] };
    batchQueue: string[];
    currentBatch: string | null | undefined;
    batchesStartPending: string[];
    batches: { [key: string]: BatchData };
    items: { [key: string]: BatchItem };
    activeIds: Array<string | string[]>;
    aborts: AbortsMap;
};

type UpdateStateMethod = (updater: (state: State) => void) => void;
type GetStateMethod = () => State;

export type QueueState = {
    uploaderId: string;
    getOptions: () => UploaderCreateOptions;
    getState: GetStateMethod;
    getCurrentActiveCount: () => number;
    updateState: UpdateStateMethod;
    trigger: TriggerMethod;
    runCancellable: Cancellable;
    sender: ItemsSender;
    handleItemProgress: (item: BatchItem, completed: number, loaded: number, total: number) => void;
    clearAllUploads: () => void;
    clearBatchUploads: (batchId: string) => void;
};

export type UploaderQueue = {
    updateState: UpdateStateMethod;
    getState: GetStateMethod;
    runCancellable: Cancellable;
    uploadBatch: (batch: Batch, batchOptions?: UploaderCreateOptions | null) => void;
    addBatch: (batch: Batch, batchOptions: UploaderCreateOptions) => Batch;
    abortItem: (id: string) => boolean;
    abortBatch: (id: string) => void;
    abortAll: () => void;
    clearPendingBatches: () => void;
    uploadPendingBatches: (uploadOptions?: UploadOptions | null) => void;

    cancelBatch: (batch: Batch) => void;
};

export type ProcessNextMethod = (queue: QueueState) => Promise<void> | void;

export type FinishedItemData = {
    id: string;
    info: UploadData;
};
