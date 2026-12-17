import { fetchMeta, metaAfter, type Meta } from '$lib/meta';
import { listFollows, type Label } from '$lib/follows';

export type ChannelStatus = Meta & { channel: string; labels: Label[] };
export type GroupMode = 'none' | 'label' | 'game';
export type Group = { key: string; name: string; color?: string; channels: ChannelStatus[] };

/**
 * The signed-in user's followed channels with their live status, refreshed on demand.
 * The dependencies are parameters so tests can pass fakes.
 */
export class FollowedOverview {
	channels = $state<ChannelStatus[]>([]);
	/** true once a refresh got the follow list */
	loaded = $state(false);
	/** true when the last refresh failed in part (some meta) or whole (the follow list) */
	failed = $state(false);
	/** time of the last refresh where every request succeeded; null until then */
	lastRefreshedAt = $state<number | null>(null);
	live = $derived(this.channels.filter((c) => c.is_live));
	offline = $derived(this.channels.filter((c) => !c.is_live));

	#refreshing = false;

	constructor(private deps = { listFollows, fetchMeta }) {}

	/**
	 * Reloads follows and meta. Returns the channels that went live since the previous refresh
	 * (none on the first load or on failure). A call while one is running does nothing: both
	 * would diff against the same list and report the same channels twice.
	 */
	async refresh(): Promise<ChannelStatus[]> {
		if (this.#refreshing) return [];
		this.#refreshing = true;
		try {
			const follows = await this.deps.listFollows();
			const before = new Map(this.channels.map((c) => [c.channel, c]));
			let failed = false;
			const next = await Promise.all(
				follows.map(async ({ channel, labels }): Promise<ChannelStatus> => {
					const result = await this.deps.fetchMeta(channel);
					if (result.kind === 'transient') failed = true;
					return { ...metaAfter(result, before.get(channel)), channel, labels };
				})
			);
			const wentLive = newlyLive(this.channels, next);
			this.channels = next;
			this.loaded = true;
			this.failed = failed;
			if (!failed) this.lastRefreshedAt = Date.now();
			return wentLive;
		} catch {
			// PocketBase unreachable: keep showing the last good list and say so
			this.failed = true;
			return [];
		} finally {
			this.#refreshing = false;
		}
	}
}

/** Channels live in `next` that were followed and offline in `prev`; an empty `prev` (first load) yields none. */
function newlyLive(prev: ChannelStatus[], next: ChannelStatus[]): ChannelStatus[] {
	const wasOffline = new Set(prev.filter((c) => !c.is_live).map((c) => c.channel));
	return next.filter((c) => c.is_live && wasOffline.has(c.channel));
}

/**
 * Split channels into groups. By label: a channel appears under each of its labels, groups A–Z.
 * By game: one group per game, most total viewers first. Channels without a label/game go last.
 * Mode 'none' returns one unnamed group.
 */
export function groupsOf(channels: ChannelStatus[], mode: GroupMode): Group[] {
	if (mode === 'none') return [{ key: '', name: '', channels }];
	const groups = new Map<string, Group>();
	const rest: ChannelStatus[] = [];
	for (const c of channels) {
		const keys =
			mode === 'label'
				? c.labels.map((l) => ({ key: l.id, name: l.name, color: l.color }))
				: c.game
					? [{ key: c.game, name: c.game }]
					: [];
		if (!keys.length) rest.push(c);
		for (const k of keys) {
			if (!groups.has(k.key)) groups.set(k.key, { ...k, channels: [] });
			groups.get(k.key)!.channels.push(c);
		}
	}
	const viewers = (g: Group) => g.channels.reduce((sum, c) => sum + (c.viewers ?? 0), 0);
	const sorted = [...groups.values()].sort(
		(a, b) => (mode === 'game' ? viewers(b) - viewers(a) : 0) || a.name.localeCompare(b.name)
	);
	if (rest.length)
		sorted.push({ key: '', name: mode === 'label' ? 'Unlabeled' : 'No category', channels: rest });
	return sorted;
}
