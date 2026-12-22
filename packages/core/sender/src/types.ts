import type {
    BatchItem,
    UploadData,
    SendOptions,
} from "@rpldy/shared";

//SendOptions is defined in shared (it always was part of shared's public types), sender re-exports it
export type { SendOptions };

export type SenderProgressEvent = { total: number; loaded: number };

export type OnProgress = (e: SenderProgressEvent, objs: Record<string, unknown>[]) => void;

export type XhrSendConfig = {
    preRequestHandler: (
        issueRequest: (requestUrl?: string, requestData?: unknown, requestOptions?: Record<string, any>) => Promise<XMLHttpRequest>,
        items: BatchItem[],
        url: string,
        options: SendOptions,
        onProgress: OnProgress | undefined,
        config: XhrSendConfig,
    ) => Promise<XMLHttpRequest>;
    getRequestData: (items: BatchItem[], options: SendOptions) => unknown;
};

export type SendResult = {
    request: Promise<UploadData>;
    abort: () => boolean;
    senderType: string;
};

/**
 * @param {string} [url] - Some senders may not require a URL. Internal Uploady senders do require it and will throw if not provided
 */
export type SendMethod<T extends SendOptions = SendOptions> =
    (item: BatchItem[], url: string | undefined, options: T, onProgress?: OnProgress) => SendResult;
