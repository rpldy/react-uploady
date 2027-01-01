import type { ChunkedOptions, MandatoryChunkedOptions } from "@rpldy/chunked-sender";
import type {
    ItemInfo,
    ResumeStartEventData,
    ResumeStartEventResponse,
    PartStartEventData,
    PartStartResponseData,
} from "./tusSender/types";

export interface TusOptions extends ChunkedOptions {
	//TUS server version (default: "1.0.0")
	version?: string;
	//whether to perform OPTIONS request in beginning of session (default: false)
    //returned results may override some of the options
    featureDetection?: boolean;
	//URL to query for TUS server feature detection, in case different from upload URL (default: null)
	featureDetectionUrl?: string | null;
    //optional callback to return different options based on server declared extensions
	onFeaturesDetected?: (extensions: string[]) => TusOptions | void;
	//whether to resume an incomplete upload in case a local key is found
	resume?: boolean;
    //https://tus.io/protocols/resumable-upload.html#upload-defer-length (default: false)
    deferLength?: boolean;
    //whether to use X-HTTP-Method-Override header instead of PATCH (default: false)
    overrideMethod?: boolean;
	//whether to send data already with the creation request (default: false)
	sendDataOnCreate?: boolean;
    //the key prefix to use for persisting resumable info about files (default: "__rpldy-tus__")
    storagePrefix?: string;
    //milliseconds to wait before retrying a locked resumable file (default: 2000)
    lockedRetryDelay?: number;
	//whether to remove URL from localStorage when upload finishes successfully (default: false)
	forgetOnSuccess?: boolean;
	//Whether to ignore File's modified date when creating key for storage (default: false)
	ignoreModifiedDateInStorage?: boolean;
    //Headers to use for the resume check (HEAD) request
    resumeHeaders?: Record<string, string>;
}

//options after getMandatoryOptions merged the defaults in
export type MandatoryTusOptions = TusOptions & MandatoryChunkedOptions &
    Required<Omit<TusOptions, "onFeaturesDetected" | "resumeHeaders">>;

export type RequestResult<T> = {
	request: Promise<T>;
	abort: () => boolean;
};

export type State = {
	options: MandatoryTusOptions;
	items: Record<string, ItemInfo>;
	featureDetection: {
		extensions: string | null | undefined;
		version: string | null | undefined;
		processed: boolean;
	};
};

export type TusState = {
	getState: () => State;
	updateState: (updater: (state: State) => void) => State;
};

//the names the old hand-written types/index.d.ts published (tus-uploady's types import them)
export type TusResumeStartEventData = ResumeStartEventData;
export type TusResumeStartEventResponse = void | boolean | ResumeStartEventResponse;
export type TusPartStartEventData = PartStartEventData;
export type TusPartStartEventResponse = void | PartStartResponseData;

export type {
    ResumeStartEventData,
    ResumeStartEventResponse,
    PartStartEventData,
    PartStartResponseData,
};
