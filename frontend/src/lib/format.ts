/** "hexline", "twitch.tv/hexline", "https://www.twitch.tv/hexline?x" → "hexline"; '' when it isn't a valid login. */
export function channelFrom(input: string): string {
	const s = input
		.trim()
		.replace(/^https?:\/\//i, '')
		.replace(/^((www|m)\.)?twitch\.tv\//i, '');
	const name = s.split(/[/?#]/)[0].toLowerCase();
	return /^[a-z0-9_]{1,25}$/.test(name) ? name : '';
}

export function formatViewers(count: number): string {
	return new Intl.NumberFormat('en', { notation: 'compact' }).format(count);
}

export function formatUptime(startedAt: string, now: number): string {
	const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = seconds % 60;
	return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

/** "3 hours ago", "2 days ago" — coarsest unit that is at least 1. */
export function formatAgo(iso: string, now: number): string {
	const seconds = (Date.parse(iso) - now) / 1000;
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		['year', 31536000],
		['month', 2592000],
		['day', 86400],
		['hour', 3600],
		['minute', 60]
	];
	const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
	for (const [unit, size] of units) {
		if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
	}
	return 'just now';
}

// Catppuccin Latte accents: saturated enough to read on both themes
export const suggestedColors = [
	'#d20f39',
	'#fe640b',
	'#df8e1d',
	'#40a02b',
	'#179299',
	'#04a5e5',
	'#1e66f5',
	'#7287fd',
	'#8839ef',
	'#ea76cb'
];

/** First suggested color no existing label uses yet. */
export function nextColor(labels: { color: string }[]): string {
	return suggestedColors.find((c) => !labels.some((l) => l.color === c)) ?? suggestedColors[0];
}

/** Black or white, whichever reads better on the given #rrggbb background. */
export function textOn(hex: string): string {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
	return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#000' : '#fff';
}

/** Asks for notification permission; must be called from a user gesture. No-op (undefined) if already decided. */
export function requestNotificationPermission(): Promise<NotificationPermission> | undefined {
	return typeof Notification !== 'undefined' && Notification.permission === 'default'
		? Notification.requestPermission()
		: undefined;
}

/** Channels live in `next` that were followed and offline in `prev`; an empty `prev` (first load) yields none. */
export function newlyLive<T extends { channel: string; is_live: boolean }>(prev: T[], next: T[]): T[] {
	const wasOffline = new Set(prev.filter((c) => !c.is_live).map((c) => c.channel));
	return next.filter((c) => c.is_live && wasOffline.has(c.channel));
}

/** Sort comparator: most recent last broadcast first, channels without one last. */
export function byLastLive(
	a: { last_broadcast: { started_at: string } | null },
	b: { last_broadcast: { started_at: string } | null }
): number {
	const t = (c: typeof a) => Date.parse(c.last_broadcast?.started_at ?? '') || 0;
	return t(b) - t(a);
}
