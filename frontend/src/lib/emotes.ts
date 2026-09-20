import type { ChatMessage } from './chat';

export type EmoteMap = Map<string, string>;
export type Part = { text: string } | { emote: string; url: string };

const j = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

/** Loads global + channel 7TV/BTTV/FFZ emotes straight from the browser. Failures are skipped. */
export async function loadThirdPartyEmotes(roomId: string): Promise<EmoteMap> {
	const map: EmoteMap = new Map();
	const seven = (set: any) =>
		set?.emotes?.forEach((e: any) => map.set(e.name, `https://cdn.7tv.app/emote/${e.id}/1x.webp`));
	const bttv = (list: any[] | undefined) =>
		list?.forEach((e) => map.set(e.code, `https://cdn.betterttv.net/emote/${e.id}/1x.webp`));
	const ffz = (data: any) =>
		Object.values(data?.sets ?? {}).forEach((s: any) =>
			s.emoticons.forEach((e: any) => map.set(e.name, 'https:' + (e.urls['1'] ?? Object.values(e.urls)[0])))
		);

	// later sources win, so channel emotes override global ones
	const [g7, gb, gf, c7, cb, cf] = await Promise.all([
		j('https://7tv.io/v3/emote-sets/global'),
		j('https://api.betterttv.net/3/cached/emotes/global'),
		j('https://api.frankerfacez.com/v1/set/global'),
		j(`https://7tv.io/v3/users/twitch/${roomId}`),
		j(`https://api.betterttv.net/3/cached/users/twitch/${roomId}`),
		j(`https://api.frankerfacez.com/v1/room/id/${roomId}`)
	]);
	seven(g7); bttv(gb); ffz(gf);
	seven(c7?.emote_set); bttv([...(cb?.channelEmotes ?? []), ...(cb?.sharedEmotes ?? [])]); ffz(cf);
	return map;
}

/** Splits a message into text and emote parts: Twitch-native emotes by position, third-party by word. */
export function toParts(msg: ChatMessage, thirdParty: EmoteMap): Part[] {
	const chars = Array.from(msg.text); // Twitch emote indices count code points
	const parts: Part[] = [];
	let cursor = 0;

	const pushText = (s: string) => {
		for (const tok of s.split(/(\s+)/)) {
			const url = thirdParty.get(tok);
			if (url) parts.push({ emote: tok, url });
			else if (tok) {
				const last = parts[parts.length - 1];
				if (last && 'text' in last) last.text += tok;
				else parts.push({ text: tok });
			}
		}
	};

	for (const e of msg.emotes) {
		pushText(chars.slice(cursor, e.start).join(''));
		parts.push({
			emote: chars.slice(e.start, e.end + 1).join(''),
			url: `https://static-cdn.jtvnw.net/emoticons/v2/${e.id}/default/light/1.0`
		});
		cursor = e.end + 1;
	}
	pushText(chars.slice(cursor).join(''));
	return parts;
}
