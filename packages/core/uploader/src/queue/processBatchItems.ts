import {
    FILE_STATES,
    logger,
} from "@rpldy/shared";
import { UPLOADER_EVENTS } from "../consts";
import processFinishedRequest from "./processFinishedRequest";
import { getItemsPrepareUpdater } from "./preSendPrepare";
import { getIsItemFinalized } from "./itemHelpers";
import { getBatchDataFromItemId } from "./batchHelpers";

import type { BatchItem, UploadData } from "@rpldy/shared";
import type { SendResult } from "@rpldy/sender";
import type { QueueState, ProcessNextMethod, FinishedItemData } from "./types";
import type { ItemsSendData } from "./preSendPrepare";

const preparePreRequestItems = getItemsPrepareUpdater<BatchItem[]>(
    UPLOADER_EVENTS.REQUEST_PRE_SEND,
    (items: BatchItem[]) => items,
    (items: BatchItem[], options) => ({ items, options }));

const updateUploadingState = (queue: QueueState, items: BatchItem[], sendResult: SendResult) => {
    queue.updateState((state) => {
        items.forEach((bi) => {
            const item = state.items[bi.id];
            item.state = FILE_STATES.UPLOADING;
            state.aborts[bi.id] = sendResult.abort;
        });
    });
};

const sendAllowedItems = (queue: QueueState, itemsSendData: ItemsSendData, next: ProcessNextMethod) => {
    const { items, options } = itemsSendData;
    const batch = queue.getState().batches[items[0].batchId]?.batch;

    if (batch) {
        //batch can be removed when using async pre-send/batch-start returning after user abort
        let sendResult: SendResult;

        try {
            sendResult = queue.sender.send(items, batch, options);
        } catch (ex) {
            logger.debugLog(`uploader.queue: sender failed with unexpected error`, ex);
            //provide error result so file(s) are marked as failed
            sendResult = {
                request: Promise.resolve({
                    status: 0,
                    state: FILE_STATES.ERROR,
                    response: (ex as Error).message,
                }),
                abort: () => false,
                senderType: "exception-handler",
            };
        }

        const { request } = sendResult;

        updateUploadingState(queue, items, sendResult);

        request
            //wait for server request to return
            .then((requestInfo: UploadData) => {
                const finishedData: FinishedItemData[] = items.map((item) => ({
                    id: item.id,
                    info: requestInfo,
                }));

                processFinishedRequest(queue, finishedData, next);
            });
    }
};

const reportCancelledItems = (queue: QueueState, items: BatchItem[], cancelledResults: boolean[], next: ProcessNextMethod): boolean => {
    const cancelledItemsIds: string[] = cancelledResults
        .map((isCancelled: boolean, index: number) => isCancelled ? items[index].id : null)
        .filter(Boolean) as string[];

    if (cancelledItemsIds.length) {
        const finishedData: FinishedItemData[] = cancelledItemsIds.map((id: string) => ({
            id,
            info: { status: 0, state: FILE_STATES.CANCELLED, response: "cancel" },
        }));

        processFinishedRequest(queue, finishedData, next); //report about cancelled items
    }

    return !!cancelledItemsIds.length;
};

const reportPreparedError = (error: any, queue: QueueState, items: BatchItem[], next: ProcessNextMethod) => {
    const finishedData: FinishedItemData[] = items.map(({ id }: BatchItem) => ({
        id,
        info: { status: 0, state: FILE_STATES.ERROR, response: error },
    }));

    processFinishedRequest(queue, finishedData, next); //report about failed items
};

//make sure item is still pending. Something might have changed while waiting for ITEM_START handling. Maybe someone called abort...
const getAllowedItem = (id: string, queue: QueueState) => {
    const item: BatchItem = queue.getState().items[id];
    return item && !getIsItemFinalized(item) ? item : undefined;
};

type ProcessingParams = {
    allowedItems: BatchItem[],
    cancelledResults: boolean[],
    queue: QueueState,
    items: BatchItem[],
    ids: string[],
    next: ProcessNextMethod,
};

const processAllowedItems = ({ allowedItems, cancelledResults, queue, items, ids, next }: ProcessingParams) => {
    const afterPreparePromise: Promise<ItemsSendData | void> = allowedItems.length ?
        preparePreRequestItems(queue, allowedItems) :
        Promise.resolve();

    let finalCancelledResults = cancelledResults;

    return afterPreparePromise
        .catch((err) => {
            logger.debugLog("uploader.queue: encountered error while preparing items for request", err);
            reportPreparedError(err, queue, items, next);
        })
        .then((itemsSendData: ItemsSendData | void) => {
            let nextP;
            if (itemsSendData) {
                if (itemsSendData.cancelled) {
                    finalCancelledResults = ids.map(() => true);
                } else {
                    //make sure files aren't aborted while async prepare was waiting
                    const hasAborted = itemsSendData.items
                        .some((item) => getIsItemFinalized(item));

                    if (!hasAborted) {
                        //we dont need to wait for the response here
                        sendAllowedItems(queue, {
                            items: itemsSendData.items,
                            options: itemsSendData.options,
                        }, next);
                    } else {
                        logger.debugLog("uploader.queue: send data contains aborted items - not sending");
                    }
                }
            }

            //if not cancelled we can go to process more items immediately (and not wait for upload responses)
            if (!reportCancelledItems(queue, items, finalCancelledResults, next)) {
                nextP = next(queue); //when concurrent is allowed, we can go ahead and process more
            }

            //returning promise for testing purposes
            return nextP;
        });
};

//send group of items to be uploaded
const processBatchItems = (queue: QueueState, ids: string[], next: ProcessNextMethod): Promise<void> => {
    const state = queue.getState();
    //ids will have more than one when grouping is allowed
    let items: any[] = Object.values(state.items);
    items = items.filter((item: BatchItem) =>
        //ensure item was not finalized (ex: aborted) while waiting for async BATCH_START
        ids.includes(item.id) && !getIsItemFinalized(item));

    //allow user code cancel items from start event handler(s)
    //returning promise for testing purposes
    return Promise.all(items.map((i: BatchItem) => {
        const { batchOptions } = getBatchDataFromItemId(queue, i.id);
        return queue.runCancellable(UPLOADER_EVENTS.ITEM_START, i, batchOptions);
    }))
        .then((cancelledResults) => {
            const allowedItems: BatchItem[] = cancelledResults
                .map((isCancelled: boolean, index: number): BatchItem | null | undefined =>
                    isCancelled ? null : getAllowedItem(items[index].id, queue))
                .filter(Boolean) as BatchItem[];

            return {
                allowedItems,
                cancelledResults,
                queue,
                items,
                ids,
                next,
            };
        })
        .then(processAllowedItems);
};

export default processBatchItems;
