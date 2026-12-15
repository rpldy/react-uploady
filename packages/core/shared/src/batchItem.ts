import { FILE_STATES } from "./enums";
import type { FileStatesEnum as FileStatesType } from "./enums";
import type { BatchItem, UploadInfo } from "./types";

const BISYM = Symbol.for("__rpldy-bi__");

let iCounter = 0;

const getBatchItemWithUrl = (batchItem: any, url: string): BatchItem => {
    batchItem.url = url;
    return batchItem;
};

const getBatchItemWithFile = (batchItem: any, file: any): BatchItem => {
    batchItem.file = file;
    return batchItem;
};

const isLikeFile = (f: any) => f && (f instanceof File || f instanceof Blob || !!(typeof f === "object" && f.name && f.type));

const getIsBatchItem = (obj: any): boolean => {
    return !!(typeof obj === "object" &&
        obj.id && obj.batchId &&
        obj[BISYM] === true);
};

const createBatchItem = (f: UploadInfo, batchId: string, isPending: boolean = false): BatchItem => {
    const isAlreadyBatchItem = getIsBatchItem(f);
    iCounter += (isAlreadyBatchItem) ? 0 : 1;

    //keep existing id for recycled items
    const id = isAlreadyBatchItem && (f as BatchItem).id && typeof (f as BatchItem).id === "string" ? (f as BatchItem).id : `${batchId}.item-${iCounter}`,
        state: FileStatesType = isPending ? FILE_STATES.PENDING : FILE_STATES.ADDED;

    let batchItem: any = {
        id,
        batchId,
        state,
        uploadStatus: 0,
        total: 0,
        completed: 0,
        loaded: 0,
        recycled: isAlreadyBatchItem,
        previousBatch: isAlreadyBatchItem ? (f as any).batchId : null,
    };

    Object.defineProperty(batchItem, BISYM, {
        value: true,
        //need writable to be able to keep prop when unwrapped from simple-state
        writable: true,
    });

    const fileData = isAlreadyBatchItem ? ((f as any).file || (f as any).url) : f;

    if (typeof fileData === "string") {
        batchItem = getBatchItemWithUrl(batchItem, fileData);
    } else if (isLikeFile(fileData)) {
        batchItem = getBatchItemWithFile(batchItem, fileData);
    } else {
        throw new Error(`Unknown type of file added: ${typeof fileData}`);
    }

    return batchItem;
};

export default createBatchItem;

export {
    getIsBatchItem,
};
