import { describe, expect, it, vi } from 'vitest';
import { FollowedOverview, groupsOf, type ChannelStatus } from './overview.svelte';
import { NO_META, type Meta, type MetaResult } from './meta';
import type { Follow, Label } from './follows';

const art: Label = { id: 'l1', name: 'Art', color: '#ff0000' };
const games: Label = { id: 'l2', name: 'Games', color: '#00ff00' };

/** An overview over fake follows and meta; change `follows` and `meta` between refreshes. */
function setup() {
	const follows: Follow[] = [
		{ id: 'f1', channel: 'alice', labels: [art] },
		{ id: 'f2', channel: 'bob', labels: [] }
	];
	const meta: Record<string, MetaResult> = {
		alice: { kind: 'ok', meta: { ...NO_META, is_live: true, title: 'Painting' } },
		bob: { kind: 'ok', meta: NO_META }
	};
	const deps = {
		listFollows: vi.fn(async () => follows),
		fetchMeta: vi.fn(async (channel: string) => meta[channel])
	};
	return { overview: new FollowedOverview(deps), follows, meta, deps };
}

const goLive = (title: string): MetaResult => ({ kind: 'ok', meta: { ...NO_META, is_live: true, title } });

describe('FollowedOverview.refresh', () => {
	it('loads follows with their meta and splits live from offline', async () => {
		const { overview } = setup();
		expect(await overview.refresh()).toEqual([]);

		expect(overview.loaded).toBe(true);
		expect(overview.failed).toBe(false);
		expect(overview.lastRefreshedAt).not.toBeNull();
		expect(overview.live.map((c) => c.channel)).toEqual(['alice']);
		expect(overview.offline.map((c) => c.channel)).toEqual(['bob']);
		expect(overview.live[0]).toMatchObject({ title: 'Painting', labels: [art] });
	});

	it('reports a channel that went live since the previous refresh', async () => {
		const { overview, meta } = setup();
		await overview.refresh();
		meta.bob = goLive('Speedrun');

		const wentLive = await overview.refresh();
		expect(wentLive.map((c) => c.channel)).toEqual(['bob']);
		expect(await overview.refresh()).toEqual([]);
	});

	it('keeps the last known status through a blip and does not report it again', async () => {
		const { overview, meta } = setup();
		await overview.refresh();
		const refreshedAt = overview.lastRefreshedAt;
		meta.alice = { kind: 'transient' };

		expect(await overview.refresh()).toEqual([]);
		expect(overview.failed).toBe(true);
		expect(overview.lastRefreshedAt).toBe(refreshedAt);
		expect(overview.live.map((c) => c.channel)).toEqual(['alice']);

		meta.alice = goLive('Painting');
		expect(await overview.refresh()).toEqual([]);
		expect(overview.failed).toBe(false);
	});

	it('keeps the last good list when the follows cannot be loaded', async () => {
		const { overview, deps } = setup();
		await overview.refresh();
		deps.listFollows.mockRejectedValueOnce(new Error('PocketBase down'));

		expect(await overview.refresh()).toEqual([]);
		expect(overview.failed).toBe(true);
		expect(overview.channels.map((c) => c.channel)).toEqual(['alice', 'bob']);
	});

	it('ignores a refresh while one is running, so nothing is reported twice', async () => {
		const { overview, meta, deps } = setup();
		await overview.refresh();
		meta.bob = goLive('Speedrun');

		const [first, second] = await Promise.all([overview.refresh(), overview.refresh()]);
		expect(first.map((c) => c.channel)).toEqual(['bob']);
		expect(second).toEqual([]);
		expect(deps.listFollows).toHaveBeenCalledTimes(2);
	});
});

describe('groupsOf', () => {
	const channel = (name: string, labels: Label[], game: string | null, viewers: number): ChannelStatus => ({
		...(NO_META as Meta),
		channel: name,
		labels,
		game,
		viewers,
		is_live: true
	});
	const a = channel('a', [art, games], 'Chess', 10);
	const b = channel('b', [games], 'Zelda', 500);
	const c = channel('c', [], null, 1000);

	it('returns one unnamed group for mode none', () => {
		expect(groupsOf([a, b, c], 'none')).toEqual([{ key: '', name: '', channels: [a, b, c] }]);
	});

	it('groups by label A–Z, a channel under each of its labels, unlabeled last', () => {
		const groups = groupsOf([a, b, c], 'label');
		expect(groups.map((g) => [g.name, g.channels.map((x) => x.channel)])).toEqual([
			['Art', ['a']],
			['Games', ['a', 'b']],
			['Unlabeled', ['c']]
		]);
		expect(groups[0].color).toBe(art.color);
	});

	it('groups by game, most viewers first, no category last', () => {
		expect(groupsOf([a, b, c], 'game').map((g) => g.name)).toEqual(['Zelda', 'Chess', 'No category']);
	});
});
