const KEY = 'streamwatch:watched';
const MAX = 24;

export function getWatched(): string[] {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '[]');
	} catch {
		return [];
	}
}

export function addWatched(channel: string) {
	const list = getWatched().filter((c) => c !== channel);
	list.unshift(channel);
	localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
}
