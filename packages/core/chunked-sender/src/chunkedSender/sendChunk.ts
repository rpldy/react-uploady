import {
    triggerUpdater,
    createBatchItem,
    logger,
    getMerge,
    pick,
    FILE_STATES
} from "@rpldy/shared";
import { unwrap } from "@rpldy/simple-state";
import xhrSend from "@rpldy/sender";
import { getChunkDataFromFile } from "../utils";
import { CHUNK_EVENTS } from "../consts";
import ChunkedSendError from "./ChunkedSendError";

import type { BatchItem, FileLike } from "@rpldy/shared";
import type { OnProgress, SendOptions, SendResult, SenderProgressEvent } from "@rpldy/sender";
import type { Chunk, ChunkedState, ChunkedTrigger, StartEventResponse } from "./types";

const getContentRangeValue = (chunk: Chunk, data: Blob | null | undefined, item: BatchItem) =>
    data && `bytes ${chunk.start}-${chunk.start + data.size - 1}/${item.file.size}`;

const mergeWithUndefined = getMerge({ undefinedOverwrites: true });

const getSkippedResult = (): SendResult => ({
    request: Promise.resolve({
        state: FILE_STATES.FINISHED,
        response: "skipping chunk as instructed by CHUNK_START handler",
        status: 200,
    }),
    abort: () => true,
    //passthrough type
    senderType: "chunk-skipped-sender",
});

const uploadChunkWithUpdatedData = (
    chunk: Chunk,
    chunkedState: ChunkedState,
    item: BatchItem,
    onProgress: OnProgress,
    trigger: ChunkedTrigger,
): Promise<SendResult> => {
    const state = chunkedState.getState();
    const unwrappedOptions = unwrap(state.sendOptions) as SendOptions;
    const headers: Record<string, any> = { ...unwrappedOptions.headers };


    if (state.sendWithRangeHeader !== false) {
        headers["Content-Range"] = getContentRangeValue(chunk, chunk.data, item);
    } else {
        logger.debugLog(`chunkedSender.sendChunk: excluding content-range header as sendWithRangeHeader is false for chunk ${chunk.id}`);
    }

    const sendOptions = {
        ...unwrappedOptions,
        headers,
    };

    //getChunkDataFromFile copies the file's name and lastModified onto the chunk blob
    const chunkItem = createBatchItem(chunk.data as unknown as FileLike, chunk.id);

    const onChunkProgress = (e: SenderProgressEvent) => {
        onProgress(e, [chunk] as unknown as Record<string, unknown>[]);
    };

    const chunkIndex = state.chunks.indexOf(chunk);

    return (triggerUpdater(trigger, CHUNK_EVENTS.CHUNK_START, {
        item: unwrap(item),
        chunk: pick(chunk, ["id", "start", "end", "index", "attempt"]),
        chunkItem: { ...chunkItem },
        sendOptions,
        url: state.url,
        chunkIndex,
        remainingCount: state.chunks.length,
        totalCount: state.chunkCount,
        //TODO: should expose chunk_progress event instead of passing callback like this
        onProgress,
    }) as Promise<StartEventResponse | boolean | null | undefined>)
        .then((response) => {
            let result;
            const updatedData: StartEventResponse & { stop?: boolean } =
                typeof response === "boolean" ? (response === false ? { stop: true } : {}) : (response || {});

            if (updatedData.stop) {
                logger.debugLog(`chunkedSender.sendChunk: received false from CHUNK_START handler - skipping chunk ${chunkIndex}, item ${item.id}`);
                result = getSkippedResult();
            } else {
                result = xhrSend([chunkItem],
                    updatedData?.url || state.url,
                    mergeWithUndefined<Partial<SendOptions> | undefined>({}, sendOptions, updatedData?.sendOptions) as SendOptions,
                    onChunkProgress);
            }

            return result;
        });
};

const sendChunk = (
    chunk: Chunk,
    chunkedState: ChunkedState,
    item: BatchItem,
    onProgress: OnProgress,
    trigger: ChunkedTrigger,
): SendResult => {
    if (!chunk.data) {
        //slice the chunk based on bit position
        chunkedState.updateState(() => {
            chunk.data = getChunkDataFromFile(item.file, chunk.start, chunk.end);
        });
    }

    if (!chunk.data) {
        throw new ChunkedSendError("chunk failure - failed to slice");
    }

    const url = chunkedState.getState().url;

    logger.debugLog(`chunkedSender.sendChunk: about to send chunk ${chunk.id} [${chunk.start}-${chunk.end}] to: ${url || ""}`);

    const chunkXhrRequest = uploadChunkWithUpdatedData(chunk, chunkedState, item, onProgress, trigger);

    const abort = () => {
        chunkXhrRequest.then(({ abort }) => abort());
        return true;
    };

    return {
        request: chunkXhrRequest.then(({ request }) => request),
        abort,
        //this type isnt relevant because it isnt exposed
        senderType: "chunk-passthrough-sender",
    };
};

export default sendChunk;
