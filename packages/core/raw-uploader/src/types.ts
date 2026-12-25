import type { Batch, Trigger, UploadInfo, UploadOptions } from "@rpldy/shared";
import type { OffMethod, OnAndOnceMethod } from "@rpldy/life-events";

export type UploaderEnhancer<T> = (uploader: UploaderType<T>, trigger: Trigger<any>) => UploaderType<T>;

export interface RawCreateOptions extends UploadOptions {
    //uploader enhancer function
    enhancer?: RawUploaderEnhancer | undefined;
    //whether multiple upload requests can be issued simultaneously (default: false)
    concurrent?: boolean | undefined;
    //the maximum allowed for simultaneous requests (default: 2)
    maxConcurrent?: number | undefined;
}

export type PendingBatch = {
    batch: Batch;
    uploadOptions: RawCreateOptions;
};

export type UploadAddMethod = (files: UploadInfo | UploadInfo[], addOptions?: UploadOptions) => Promise<void>;

export type RegisterExtensionMethod = (name: unknown, methods: { [key: string]: (...args: any[]) => void | unknown }) => void;

export type UploaderType<T> = {
    id: string;
    update: (updateOptions: T) => UploaderType<T>;
    add: UploadAddMethod;
    upload: (uploadOptions?: UploadOptions) => void;
    abort: (id?: string) => void;
    abortBatch: (id: string) => void;
    getOptions: () => T;
    clearPending: () => void;
    on: OnAndOnceMethod;
    once: OnAndOnceMethod;
    off: OffMethod;
    registerExtension: RegisterExtensionMethod;
    getExtension: (name: unknown) => Record<string, unknown>;
};

export type RawUploaderType = UploaderType<RawCreateOptions>;

export type RawUploaderEnhancer = UploaderEnhancer<RawCreateOptions>;
