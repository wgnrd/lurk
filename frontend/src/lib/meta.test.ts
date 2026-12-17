import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMeta, metaAfter, NO_META, type Meta } from './meta';

const live: Meta = { ...NO_META, is_live: true, title: 'Speedrun', viewers: 120 };

function answer(response: Response | Error) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => {
			if (response instanceof Error) throw response;
			return response;
		})
	);
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchMeta', () => {
	it('returns the meta when the backend answers', async () => {
		answer(Response.json(live));
		expect(await fetchMeta('somechannel')).toEqual({ kind: 'ok', meta: live });
		expect(fetch).toHaveBeenCalledWith('/meta/somechannel');
	});

	it('treats a 4xx as an invalid channel name', async () => {
		answer(new Response('Invalid channel name', { status: 400 }));
		expect(await fetchMeta('bad name')).toEqual({ kind: 'invalid' });
	});

	it.each([
		['a 5xx', new Response('', { status: 502 })],
		['a network error', new TypeError('Failed to fetch')],
		['a broken body', new Response('not json', { status: 200 })]
	])('treats %s as transient', async (_, response) => {
		answer(response);
		expect(await fetchMeta('somechannel')).toEqual({ kind: 'transient' });
	});
});

describe('metaAfter', () => {
	const last = { ...live, title: 'Earlier' };

	it('takes the new meta', () => {
		expect(metaAfter({ kind: 'ok', meta: live }, last)).toBe(live);
	});

	it('keeps the last known meta on a transient failure, so a blip does not flip live to offline', () => {
		expect(metaAfter({ kind: 'transient' }, last)).toBe(last);
	});

	it('shows nothing on a transient failure with no last known meta', () => {
		expect(metaAfter({ kind: 'transient' }, undefined)).toBe(NO_META);
	});

	it('drops the last known meta for an invalid name', () => {
		expect(metaAfter({ kind: 'invalid' }, last)).toBe(NO_META);
	});
});
