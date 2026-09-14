export interface ChatMessage {
	id: string;
	displayName: string;
	color: string;
	text: string;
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
	const text = rest.slice(textIndex + 2);

	return {
		id: tags['id'] ?? `${Date.now()}-${Math.random()}`,
		displayName: tags['display-name'] || 'anonymous',
		color: tags['color'] || DEFAULT_COLOR,
		text
	};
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

export function connectChat(
	channel: string,
	onMessage: (message: ChatMessage) => void
): () => void {
	const nick = randomAnonNick();
	const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

	ws.onopen = () => {
		ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
		ws.send(`NICK ${nick}`);
		ws.send(`JOIN #${channel.toLowerCase()}`);
	};

	ws.onmessage = (event: MessageEvent<string>) => {
		for (const line of event.data.split('\r\n')) {
			if (!line) continue;
			if (line.startsWith('PING')) {
				ws.send('PONG :tmi.twitch.tv');
				continue;
			}
			const message = parseIrcLine(line);
			if (message) {
				onMessage(message);
			}
		}
	};

	return () => {
		ws.close();
	};
}

export { MAX_MESSAGES };
