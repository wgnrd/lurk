/** What `/meta/{channel}` returns; mirrors backend/services/twitch_gql.py. */
export interface Meta {
	is_live: boolean;
	title: string | null;
	game: string | null;
	viewers: number | null;
	thumbnail_url: string | null;
	avatar_url: string | null;
	started_at: string | null;
	channel_not_found: boolean;
	display_name: string | null;
	description: string | null;
	offline_image_url: string | null;
	followers: number | null;
	last_broadcast: { title: string | null; game: string | null; started_at: string } | null;
}

/** A channel nothing is known about: offline, no details. */
export const NO_META: Meta = {
	is_live: false,
	title: null,
	game: null,
	viewers: null,
	thumbnail_url: null,
	avatar_url: null,
	started_at: null,
	channel_not_found: false,
	display_name: null,
	description: null,
	offline_image_url: null,
	followers: null,
	last_broadcast: null
};

/**
 * ok: the backend answered (an unknown channel is ok with `channel_not_found`).
 * invalid: the backend rejected the channel name (4xx).
 * transient: network error, 5xx or a broken body; worth retrying.
 */
export type MetaResult = { kind: 'ok'; meta: Meta } | { kind: 'invalid' } | { kind: 'transient' };

export async function fetchMeta(channel: string): Promise<MetaResult> {
	try {
		const res = await fetch(`/meta/${channel}`);
		if (res.ok) return { kind: 'ok', meta: await res.json() };
		if (res.status < 500) return { kind: 'invalid' };
	} catch {}
	return { kind: 'transient' };
}

/**
 * The meta to show after a fetch: the new one, nothing for an invalid name, or `last` on a
 * temporary failure, so a blip doesn't flip a live channel offline (and re-notify later).
 */
export function metaAfter<T extends Meta>(result: MetaResult, last: T | undefined): Meta | T {
	if (result.kind === 'ok') return result.meta;
	return (result.kind === 'transient' && last) || NO_META;
}
