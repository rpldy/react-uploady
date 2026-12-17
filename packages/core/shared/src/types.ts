import type { BATCH_STATES, FILE_STATES } from "./enums";

export type Destination = {
	//upload URL
	url?: string;
	//The name of the param in the upload request (default: input element's name)
	filesParamName?: string;
	//collection of params to pass along with the upload
	params?: Record<string, unknown>;
	//collection of headers to add to the request
	headers?: Record<string, unknown>;
    //HTTP method to use when uploading
    method?: string;
};

export type ProgressInfo = {
	done: boolean;
	failed: boolean;
	percent: number;
	response: any;
	metadata: Record<string, unknown> | null | undefined;
};

export type UploadData = {
    status: number;
	state: FILE_STATES;
	response: any;
};

export type FormatParamGroupNameMethod = (index: number, paramName: string) => string;

export type Headers = Record<string, string>;

export type FormatServerResponseMethod = (response: string, status: number, headers: Headers | undefined) => unknown;

export type IsSuccessfulCall = (xhr: XMLHttpRequest) => boolean;

export interface BatchItemBase {
	id: string;
	batchId: string;
	state: FILE_STATES;
	uploadResponse?: any;
    uploadStatus: number;
	//percentage of upload completed
	completed: number;
	//bytes uploaded
	loaded: number;
    //total bytes
	total: number;
	recycled: boolean;
    previousBatch?: string | null;
}

export type FileLike = {
	name: string;
	size: number;
	type: string;
	lastModified: number;
};

export interface BatchUrl extends BatchItemBase {
	url: string;
}

export interface BatchFile extends BatchItemBase {
	file: FileLike;
}

export type BatchItem = BatchUrl & BatchFile;

export type UploadInfo = string | FileLike | BatchItem;

export type Batch = {
	id: string;
	uploaderId: string;
	items: BatchItem[];
	state: BATCH_STATES;
    //percentage of upload completed for batch items
    completed: number;
    //sum of bytes uploaded for batch items
    loaded: number;
    //sum of bytes of all items in the batch
    total: number;
    //number of items originally added to batch when its created
    orgItemCount: number;
    additionalInfo: string | null;
};

export type FileFilterMethod = (file: File | string, index: number, files: File[] | string[]) => boolean | Promise<boolean | undefined> | undefined;

//kept in shared (and not only in sender) since it was always part of shared's public types
export interface SendOptions {
    method: string;
    paramName: string;
    params?: Record<string, unknown>;
    headers?: Record<string, unknown>;
    forceJsonResponse?: boolean;
    withCredentials?: boolean;
    formatGroupParamName?: FormatParamGroupNameMethod;
    sendWithFormData?: boolean;
    formDataAllowUndefined?: boolean;
    formatServerResponse?: FormatServerResponseMethod;
    isSuccessfulCall?: IsSuccessfulCall;
}

export interface UploadOptions extends Partial<SendOptions> {
	//automatically upload files when they are added (default: true)
	autoUpload?: boolean | undefined;
    //clear pending batches on new upload (default: false)
    clearPendingOnAdd?: boolean | undefined;
	//optional function to determine the upload field name when more than file is grouped in a single upload
	formatGroupParamName?: FormatParamGroupNameMethod | undefined;
	//whether to group multiple files in a single request (default: false)
	grouped?: boolean | undefined;
	//The maximum of files to group together in a single request  (default: 5)
	maxGroupSize?: number | undefined;
	//optional function to use to filter by filename/url
	fileFilter?: FileFilterMethod | undefined;
	//destination properties related to the server files will be uploaded to
	destination?: Destination | undefined;
	//name (attribute) of the file input field (default: "file")
	inputFieldName?: string | undefined;
    //the pending/active item count threshold from which to start using the performant abort mechanism
    fastAbortThreshold?: number | undefined;
    //metadata set by the user and isn't used for the upload in any way, a convenience to pass data around
    userData?: any | undefined;
}

export type Trigger<T> = (name: string, ...args: unknown[]) => Promise<T | null | undefined>[];

export type Cancellable = (name: string, ...args: unknown[]) => Promise<boolean>;

export type TriggerCancellableOutcome = Promise<boolean> | Cancellable;

export type Updater<T> = (name: string, ...args: unknown[]) => Promise<T | null | undefined>;

export type RequestOptions = {
    method?: string;
    headers?: Record<string, string>;
    withCredentials?: boolean;
    preSend?: (xhr: XMLHttpRequest) => void;
};
