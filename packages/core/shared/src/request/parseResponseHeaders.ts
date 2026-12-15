import { debugLog } from "../logger";
import type { Headers } from "../types";

const parseResponseHeaders = (xhr: XMLHttpRequest): Headers | undefined => {
    let resHeaders: Headers | undefined;

    try {
        resHeaders = xhr.getAllResponseHeaders().trim()
            .split(/[\r\n]+/)
            .reduce((res, line: string) => {
                const [key, val] = line.split(": ");
                res[key] = val;
                return res;
            }, {} as Headers);
    } catch (ex) { // eslint-disable-line
        debugLog("uploady.request: failed to read response headers", xhr);
    }

    return resHeaders;
};

export default parseResponseHeaders;
