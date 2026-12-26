import createChunkedSender from "./chunkedSender";
import getChunkedEnhancer from "./getChunkedEnhancer";
import { CHUNKING_SUPPORT, getChunkDataFromFile } from "./utils";
import { CHUNK_EVENTS, CHUNKED_SENDER_TYPE } from "./consts";
import { DEFAULT_OPTIONS as CHUNKED_DEFAULT_OPTIONS } from "./defaults";

export default getChunkedEnhancer;

const DEFAULT_CHUNK_SIZE = CHUNKED_DEFAULT_OPTIONS.chunkSize;

//declared by the old types/index.d.ts but never exported at runtime, kept so the published types don't lose it (see plans/flow-to-ts.md)
export declare const hasWindow: boolean;

export {
    CHUNK_EVENTS,
    CHUNKING_SUPPORT,
    CHUNKED_SENDER_TYPE,
	CHUNKED_DEFAULT_OPTIONS,
    DEFAULT_CHUNK_SIZE,

    getChunkedEnhancer,
    createChunkedSender,
	getChunkDataFromFile,
};

export type {
    ChunkedOptions,
    MandatoryChunkedOptions,
    ChunkedSender,
	ChunkedSendOptions,
    ChunkEventData,
    ChunkStartEventData,
    ChunkFinishEventData,
} from "./types";

export type {
    OnProgress,
    SendOptions,
    SendResult,
} from "@rpldy/sender";
