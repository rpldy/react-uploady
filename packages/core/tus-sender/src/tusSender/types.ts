import type { BatchItem, UploadData } from "@rpldy/shared";
import type { ChunkEventData } from "@rpldy/chunked-sender";

export type ParallelPartData = {
    identifier: string;
    item: BatchItem;
    start: number;
    end: number;
    orgItemId: string;
};

export type ItemInfo = {
	id: string;
	uploadUrl: string | null | undefined;
	size: number;
	offset: number;
	abort?: () => boolean;
    //only available for parallel tus upload
	parallelParts?: ParallelPartData[];
    //these props will be populated only for items that represent a parallel part:
    parallelIdentifier: string | null | undefined;
    orgItemId: string | null | undefined;
};

export type InitData = {
	uploadUrl: string;
	offset?: number;
	isNew?: boolean;
	isDone?: boolean;
	canResume?: boolean;
};

export type InitUploadResult = {
	request: Promise<InitData | null | undefined>;
	abort: () => boolean;
};

export type ResumeStartEventData = {
    url: string;
    item: BatchItem;
    resumeHeaders?: Record<string, string>;
};

export type ResumeStartEventResponse = {
    url?: string;
    resumeHeaders?: Record<string, string>;
};

export type PartStartEventData = {
    url: string;
    item: BatchItem;
    headers: Record<string, string>;
    chunk: ChunkEventData;
};

export type PartStartResponseData = {
    url?: string;
    headers?: Record<string, string>;
};

export type InitRequestResult = { abort: () => boolean; request: Promise<UploadData> };
