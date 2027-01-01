import type {
    UploadInfo,
    UploadOptions,
    BatchItem,
    Batch,
    Trigger,
} from "@rpldy/shared";

import type { OnAndOnceMethod } from "@rpldy/life-events";
import type { UploaderType as GenericUploaderType, RawUploaderType, RawCreateOptions } from "@rpldy/raw-uploader";
import type { SendResult, SendMethod } from "@rpldy/sender";
import type { CreateOptionsWithAbort } from "@rpldy/abort";

//the published types (CreateOptions, UploaderType, UploaderEnhancer, UploaderCreator) follow the old hand-written types/index.d.ts
export interface CreateOptions extends RawCreateOptions {
    enhancer?: UploaderEnhancer | undefined;
    send?: SendMethod | undefined;
}

export type UploaderType = RawUploaderType & {
    update: (updateOptions: CreateOptions) => UploaderType;
    getOptions: () => CreateOptions;
};

export type UploaderEnhancer = (uploader: UploaderType, trigger: Trigger<any>) => UploaderType;

export type UploaderCreator = (options?: CreateOptions) => UploaderType;

export type UploaderCreateOptions = CreateOptionsWithAbort & {
    //the send method to use. Allows overriding the method used to send files to the server for example using a mock (default: @rpldy/sender)
    send?: SendMethod<any> | null;
};

export type BatchItemSenderSendMethod = (items: BatchItem[], batch: Batch, options: UploaderCreateOptions) => SendResult;

export type ItemsSender = {
    send: BatchItemSenderSendMethod;
    on: OnAndOnceMethod;
};

export type UploaderProcessor = {
    abort: (id?: string) => void;
    abortBatch: (batchId: string) => void;
    addNewBatch: (
        files: UploadInfo | UploadInfo[],
        processOptions: UploaderCreateOptions
    ) => Promise<Batch | null>;
    clearPendingBatches: () => void;
    processPendingBatches: (uploadOptions?: UploadOptions | null) => void;
};

export type UploadyUploaderType = GenericUploaderType<UploaderCreateOptions>;
