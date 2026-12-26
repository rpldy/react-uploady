import { logger } from "@rpldy/shared";
import xhrSend from "@rpldy/sender";
import { getMandatoryOptions } from "../utils";
import processChunks from "./processChunks";

import type { BatchItem, Trigger } from "@rpldy/shared";
import type { OnProgress, SendResult } from "@rpldy/sender";
import type { ChunkedOptions, ChunkedSender, ChunkedSendOptions } from "../types";
import type { ChunkedTrigger } from "./types";

const createChunkedSender = (chunkedOptions?: ChunkedOptions | null, trigger?: Trigger<any>): ChunkedSender => {
    const options = getMandatoryOptions(chunkedOptions);

    const send = (items: BatchItem[], url: string | undefined, sendOptions: ChunkedSendOptions, onProgress?: OnProgress): SendResult => {
        let result;

        if (!options.chunked || items.length > 1 || items[0].url || !items[0].file.size) {
            result = xhrSend(items, url, sendOptions, onProgress);
            logger.debugLog(`chunkedSender: sending items as normal, un-chunked requests`);
        } else {
            logger.debugLog(`chunkedSender: sending file as a chunked request`);
            result = processChunks(
                items[0],
                options,
                url,
                sendOptions,
                //uploader always passes onProgress
                onProgress as OnProgress,
                //the old types/index.d.ts didn't declare trigger, so it stays optional. It's required to send chunks
                trigger as ChunkedTrigger);
        }

        return result;
    };

    return {
        send,
    };
};

export default createChunkedSender;
