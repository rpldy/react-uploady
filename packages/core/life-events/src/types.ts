export type Options = {
	//whether clients can register to unspecified events in advance (default: true)
	allowRegisterNonExistent?: boolean,
	//whether events can be added after initialization (default: true)
	canAddEvents?: boolean,
	//whether events can be removed (default: true)
	canRemoveEvents?: boolean,
	//whether to collect registration and trigger stats (default: false)
	collectStats?: boolean,
};

export type TriggerMethod = (name: unknown, ...args: unknown[]) => unknown;

export type EventCallback = (...args: any[]) => unknown;

export type OffMethod = (name: unknown, cb?: EventCallback) => void;

export type OnAndOnceMethod = (name: unknown, cb: EventCallback) => OffMethod;

export type WithLife = {
	on: OnAndOnceMethod,
	once: OnAndOnceMethod,
	off: OffMethod,
};

export type LifeEventsAPI<T> = {
	target: T & WithLife,
	trigger: TriggerMethod,
	addEvent: (name: unknown) => void,
	removeEvent: (name: unknown) => void,
	hasEvent: (name: unknown) => boolean,
	hasEventRegistrations: (name: unknown) => boolean,
};

export type LifePack<T> = {
	resolve: () => T,
};

export type RegItem = {
	name: any,
	cb: EventCallback,
	once: boolean,
};
