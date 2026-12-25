import type { RawCreateOptions, RawUploaderType } from "./types";

export type {
    UploaderEnhancer,
    RawCreateOptions,
    UploaderType,
    PendingBatch,
    UploadAddMethod,
    RegisterExtensionMethod,
    RawUploaderType,
    RawUploaderEnhancer,
} from "./types";

//shortcut: type-only, there is no runtime export yet (kept from the old hand-written types/index.d.ts); implement when this package holds the uploader
export declare const createRawUploader: (options: RawCreateOptions) => RawUploaderType;
