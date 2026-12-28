import { abortAll, abortBatch, abortItem } from "./abort";
import type { RawCreateOptions, UploaderEnhancer, UploaderType } from "@rpldy/raw-uploader";

const getAbortEnhancer = <T extends RawCreateOptions = RawCreateOptions>(): UploaderEnhancer<T> => {
    /**
     * an uploader enhancer function to add abort functionality
     */
    return (uploader: UploaderType<T>): UploaderType<T> => {
        //the abort methods are uploader options, but T doesn't declare them
        uploader.update({ abortAll, abortBatch, abortItem } as any);
        return uploader;
    };
};

export default getAbortEnhancer;
