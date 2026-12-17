//real enums (and not frozen objects + union types) so the published types stay the same as before (ex: FILE_STATES.PENDING as a type)
export enum BATCH_STATES {
    PENDING = "pending",
    ADDED = "added",
    PROCESSING = "processing",
    UPLOADING = "uploading",
    CANCELLED = "cancelled",
    FINISHED = "finished",
    ABORTED = "aborted",
    ERROR = "error",
}

Object.freeze(BATCH_STATES);

export type BatchStatesEnum = BATCH_STATES;

export enum FILE_STATES {
    PENDING = "pending",
    ADDED = "added",
    UPLOADING = "uploading",
    CANCELLED = "cancelled",
    FINISHED = "finished",
    ERROR = "error",
    ABORTED = "aborted",
}

Object.freeze(FILE_STATES);

export type FileStatesEnum = FILE_STATES;
