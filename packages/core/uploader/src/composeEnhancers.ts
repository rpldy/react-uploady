import type { Trigger } from "@rpldy/shared";
import type { UploaderType, UploaderEnhancer } from "./types";

const composeEnhancers =  (...enhancers: UploaderEnhancer[]): UploaderEnhancer =>
    (uploader: UploaderType, ...args: [trigger: Trigger<any>]) =>
        enhancers.reduce((enhanced: UploaderType, e: UploaderEnhancer) =>
            e(enhanced, ...args) || enhanced, uploader);

export default composeEnhancers;
