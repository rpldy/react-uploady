import createTusSender from "./tusSender";
import { TUS_EXT } from "./consts";

import type { UploaderType, UploaderEnhancer } from "@rpldy/uploader";
import type { Trigger } from "@rpldy/shared";
import type { TusOptions } from "./types";

const getTusEnhancer = (options?: TusOptions): UploaderEnhancer => {
    //return uploader enhancer
    return (uploader: UploaderType, trigger: Trigger<unknown>): UploaderType => {
        const sender = createTusSender(uploader, options, trigger);
        uploader.update({ send: sender.send });

        uploader.registerExtension(TUS_EXT, {
            getOptions: sender.getOptions,
        });

        return uploader;
    };
};

export default getTusEnhancer;
