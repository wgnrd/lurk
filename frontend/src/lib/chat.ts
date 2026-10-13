export interface ChatMessage {
	id: string;
	displayName: string;
	color: string;
	text: string;
	isMod: boolean;
	/** `/me` message: rendered italic in the user's color */
	isAction: boolean;
	/** badge set names, e.g. ["broadcaster", "subscriber"] */
	badges: string[];
	roomId: string;
	emotes: { id: string; start: number; end: number }[];
}

const DEFAULT_COLOR = '#8a8a8a';
const MAX_MESSAGES = 200;

/** Parses a single IRCv3 PRIVMSG line into a ChatMessage, or null if not a PRIVMSG. */
export function parseIrcLine(line: string): ChatMessage | null {
	if (!line) return null;

	let tagString = '';
	let rest = line;

	if (line.startsWith('@')) {
		const spaceIndex = line.indexOf(' ');
		tagString = line.slice(1, spaceIndex);
		rest = line.slice(spaceIndex + 1);
	}

	if (!rest.includes('PRIVMSG')) return null;

	const tags = parseTags(tagString);
	const textIndex = rest.indexOf(' :');
	if (textIndex === -1) return null;
	let text = rest.slice(textIndex + 2);
	// /me arrives as "\x01ACTION text\x01"; emote offsets are relative to the inner text
	const action = text.match(/^\x01ACTION (.*?)\x01?$/s);
	if (action) text = action[1];

	// format: "broadcaster/1,subscriber/12"
	const badges = (tags['badges'] || '').split(',').filter(Boolean).map((b) => b.split('/')[0]);

	return {
		id: tags['id'] ?? `${Date.now()}-${Math.random()}`,
		displayName: tags['display-name'] || 'anonymous',
		color: tags['color'] || DEFAULT_COLOR,
		text,
		isMod: badges.includes('moderator') || badges.includes('broadcaster'),
		isAction: !!action,
		badges,
		roomId: tags['room-id'] ?? '',
		emotes: parseEmotes(tags['emotes'])
	};
}

function parseEmotes(tag = ''): ChatMessage['emotes'] {
	// format: "25:0-4,12-16/1902:6-10"
	return tag
		.split('/')
		.filter(Boolean)
		.flatMap((entry) => {
			const [id, ranges] = entry.split(':');
			return ranges.split(',').map((r) => {
				const [start, end] = r.split('-').map(Number);
				return { id, start, end };
			});
		})
		.sort((a, b) => a.start - b.start);
}

function parseTags(tagString: string): Record<string, string> {
	const tags: Record<string, string> = {};
	if (!tagString) return tags;
	for (const pair of tagString.split(';')) {
		const eq = pair.indexOf('=');
		if (eq === -1) continue;
		tags[pair.slice(0, eq)] = pair.slice(eq + 1);
	}
	return tags;
}

export function randomAnonNick(): string {
	return 'justinfan' + Math.floor(Math.random() * 99999);
}

export type ChatStatus = 'connecting' | 'connected' | 'disconnected';

export interface ChatConnection {
	/** Closes the connection and stops any pending auto-reconnect. */
	disconnect: () => void;
	/** Reconnects immediately, resetting the auto-reconnect backoff. */
	reconnect: () => void;
}

const _RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000];

export function connectChat(
	channel: string,
	onMessage: (message: ChatMessage) => void,
	onStatusChange: (status: ChatStatus) => void
): ChatConnection {
	let ws: WebSocket | null = null;
	let reconnectTimeout: ReturnType<typeof setTimeout>;
	let attempt = 0;
	let stopped = false;

	function connect() {
		onStatusChange('connecting');
		const nick = randomAnonNick();
		ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

		ws.onopen = () => {
			attempt = 0;
			onStatusChange('connected');
			ws?.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
			ws?.send(`NICK ${nick}`);
			ws?.send(`JOIN #${channel.toLowerCase()}`);
		};

		ws.onmessage = (event: MessageEvent<string>) => {
			for (const line of event.data.split('\r\n')) {
				if (!line) continue;
				if (line.startsWith('PING')) {
					ws?.send('PONG :tmi.twitch.tv');
					continue;
				}
				const message = parseIrcLine(line);
				if (message) {
					onMessage(message);
				}
			}
		};

		ws.onclose = () => {
			if (stopped) return;
			onStatusChange('disconnected');
			const delay = _RECONNECT_DELAYS_MS[Math.min(attempt, _RECONNECT_DELAYS_MS.length - 1)];
			attempt += 1;
			reconnectTimeout = setTimeout(connect, delay);
		};
	}

	connect();

	return {
		disconnect: () => {
			stopped = true;
			clearTimeout(reconnectTimeout);
			ws?.close();
		},
		reconnect: () => {
			clearTimeout(reconnectTimeout);
			attempt = 0;
			if (ws) ws.onclose = null;
			ws?.close();
			connect();
		}
	};
}

export { MAX_MESSAGES };
