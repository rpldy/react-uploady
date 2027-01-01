import { logger, hasWindow } from "@rpldy/shared";
import createState from "@rpldy/simple-state";
import { getMandatoryOptions } from "../utils";
import getTusSend from "./tusSend";

import type { UploaderType } from "@rpldy/uploader";
import type { TusOptions, MandatoryTusOptions, State, TusState } from "../types";
import type { Trigger } from "@rpldy/shared";

const initializeState = (uploader: UploaderType, options: MandatoryTusOptions): TusState => {
    const { state, update } = createState<State>({
        options,
        items: {},
        featureDetection: {
            extensions: null,
            version: null,
            processed: false,
        }
    });

    const tusState = {
        getState: (): State => state,
        updateState: update,
    };

    if (hasWindow() && logger.isDebugOn()) {
        (window as any)[`__rpldy_${uploader.id}_tus_state`] = tusState;
    }

    return tusState;
};

const getResolvedOptions = (options?: TusOptions | null): MandatoryTusOptions => {
    const resolvedOptions = getMandatoryOptions(options);

    if ((resolvedOptions.sendDataOnCreate || resolvedOptions.parallel) && resolvedOptions.deferLength) {
        logger.debugLog(`tusSender: turning off deferLength - cannot be used when sendDataOnCreate or parallel is enabled`);
        resolvedOptions.deferLength = false;
    }

    //force chunked for TUS
    resolvedOptions.chunked = true;

    return resolvedOptions;
};

const createTusSender = (
    uploader: UploaderType,
    options: TusOptions | null | undefined,
    trigger: Trigger<unknown>
): { getOptions: () => TusOptions, send: any } => {
    const resolvedOptions = getResolvedOptions(options);
    const tusState = initializeState(uploader, resolvedOptions);

    const send = getTusSend(uploader, tusState, trigger);

    return {
        send,
        getOptions: () => tusState.getState().options,
    };
};

export default createTusSender;
