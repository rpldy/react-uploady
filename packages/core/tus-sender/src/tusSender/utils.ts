import { FILE_STATES } from "@rpldy/shared";
import type { SendOptions } from "@rpldy/sender";
import type { UploadData } from "@rpldy/shared";

const getUploadMetadata = (sendOptions: SendOptions): void | string => {
	const keys = sendOptions.params && Object.keys(sendOptions.params);

	return keys?.length ?
		keys.map((name) => `${name} ${btoa((sendOptions.params as Record<string, string>)[name])}`)
			.join(",") :
		undefined;
};

const addLocationToResponse = (request: Promise<UploadData>, location: string | null | undefined): Promise<UploadData> =>
    request.then((data: UploadData) => {
        if (data.state === FILE_STATES.FINISHED) {
            data.response.location = location;
        }

        return data;
    });

const createResumeSuccessResult = (url: string): Promise<UploadData> =>
    addLocationToResponse(Promise.resolve({
        status: 200,
        state: FILE_STATES.FINISHED,
        response: { message: "TUS server has file" },
    }), url);

const getHeadersWithoutContentRange = (headers?: Record<string, unknown> | null): Record<string, unknown> => ({
    ...headers,
    //TUS doesn't expect content-range header and may not whitelist for CORS
    "Content-Range": undefined,
});

export {
	getUploadMetadata,
    addLocationToResponse,
    getHeadersWithoutContentRange,
    createResumeSuccessResult,
};
