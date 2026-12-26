import { merge, hasWindow } from "@rpldy/shared";
import { DEFAULT_OPTIONS } from "./defaults";

import type { FileLike } from "@rpldy/shared";
import type { ChunkedOptions, MandatoryChunkedOptions } from "./types";

const getMandatoryOptions = (options?: ChunkedOptions | null): MandatoryChunkedOptions =>
    merge({}, DEFAULT_OPTIONS, options) as MandatoryChunkedOptions;

let sliceMethod: Blob["slice"] | null = null;

const isChunkingSupported = (): boolean => {
    sliceMethod = null;
    if (hasWindow() && "Blob" in window) {
        sliceMethod = Blob.prototype.slice ||
            (Blob.prototype as any).webkitSlice ||
            (Blob.prototype as any).mozSlice;
    }

    return !!sliceMethod;
};

const CHUNKING_SUPPORT: boolean = isChunkingSupported();

const getChunkDataFromFile = (file: FileLike, start: number, end: number): Blob | undefined => {
    //sliceMethod is read from Blob.prototype, FileLike may be a File or a react-native file object
    const blob = sliceMethod?.call(file as unknown as Blob, start, end, file.type) as (Blob & { name?: string; lastModified?: number }) | undefined;

    if (blob) {
        blob.name = file.name;
        blob.lastModified = file.lastModified;
    }

    return blob;
};

export {
    CHUNKING_SUPPORT,
    getMandatoryOptions,
    getChunkDataFromFile,
    isChunkingSupported, //for tests
};
