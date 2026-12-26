import { devFreeze } from "@rpldy/shared";

//a real enum (and not a frozen object) so the published type stays the same as before (ex: CHUNK_EVENTS.CHUNK_START as a type)
export enum CHUNK_EVENTS {
    CHUNK_START = "CHUNK_START",
    CHUNK_FINISH = "CHUNK_FINISH",
}

devFreeze(CHUNK_EVENTS);

export const CHUNKED_SENDER_TYPE = "rpldy-chunked-sender";
