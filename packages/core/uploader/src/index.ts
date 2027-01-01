import createUploader from "./uploader";
import composeEnhancers from "./composeEnhancers";
import { UPLOADER_EVENTS } from "./consts";
import { DEFAULT_OPTIONS } from "./defaults";

export default createUploader;

export {
    UPLOADER_EVENTS,
    DEFAULT_OPTIONS,

    composeEnhancers,
    createUploader,
};

export * from "@rpldy/sender";

export {
    FILE_STATES,
    BATCH_STATES,
} from "@rpldy/shared";

export type {
    Batch,
    BatchItem,
    FileFilterMethod,
    Trigger,
} from "@rpldy/shared";

export type {
    TriggerMethod
} from "@rpldy/life-events";

export type {
    RawCreateOptions,
    UploadAddMethod,
} from "@rpldy/raw-uploader";

export type {
    CreateOptions,
    UploaderType,
    UploaderEnhancer,
    UploaderCreator,
    UploaderCreateOptions,
    UploadyUploaderType,
} from "./types";
