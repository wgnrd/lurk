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

/** Black or white, whichever reads better on the given #rrggbb background. */
export function textOn(hex: string): string {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
	return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#000' : '#fff';
}
