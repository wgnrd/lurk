<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { loadThirdPartyEmotes, toParts, type EmoteMap } from './emotes';
	import { auth } from './pocketbase.svelte';
	import { connectChat, MAX_MESSAGES, type ChatMessage, type ChatConnection, type ChatStatus } from './chat';

	let { channel, onhide }: { channel: string; onhide: () => void } = $props();

	let messages = $state<ChatMessage[]>([]);
	let scrollEl: HTMLDivElement;
	let paused = $state(false);
	let status = $state<ChatStatus>('connecting');
	let connection: ChatConnection | null = null;
	let thirdParty = $state<EmoteMap>(new Map());
	let roomId = $state('');
	// third-party emote hosts (7TV/BTTV/FFZ) see the viewer's IP and channel, so they are
	// opt-in per account (Settings); logged-out viewers never load them
	let thirdPartyOn = $derived(!!auth.user?.third_party_emotes);

	$effect(() => {
		if (!thirdPartyOn || !roomId) {
			thirdParty = new Map();
			return;
		}
		let cancelled = false;
		loadThirdPartyEmotes(roomId).then((m) => !cancelled && (thirdParty = m));
		return () => (cancelled = true);
	});

	let tab = $state<'all' | 'mods'>('all');

	let visibleMessages = $derived(tab === 'mods' ? messages.filter((m) => m.isMod) : messages);

	// global badge images; channel-specific sub badges would need the channel's badge set
	const BADGES: Record<string, string> = {
		broadcaster: '5527c58c-fb7d-422d-b71b-f309dcb85cc1',
		moderator: '3267646d-33f0-4b17-b3df-f923a41db1d0',
		vip: 'b817aba4-fad8-49e2-b88a-7cc744dfa6ec',
		subscriber: '5d9f2208-5dd8-11e7-8513-2ff4adfae661'
	};

	function scrollToLatest() {
		scrollEl?.scrollTo({ top: scrollEl.scrollHeight });
	}

	// pause while the user is scrolled away from the bottom
	function onScroll() {
		paused = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight > 40;
	}

	onMount(() => {
		connection = connectChat(
			channel,
			async (message) => {
				if (!roomId && message.roomId) roomId = message.roomId;
				messages.push(message);
				if (messages.length > MAX_MESSAGES) {
					messages = messages.slice(messages.length - MAX_MESSAGES);
				}
				if (!paused) {
					await tick();
					scrollToLatest();
				}
			},
			(newStatus) => (status = newStatus)
		);
	});

	onDestroy(() => {
		connection?.disconnect();
	});
</script>

{#snippet tabButton(value: typeof tab, label: string)}
	<button
		onclick={async () => {
			tab = value;
			await tick();
			scrollToLatest();
		}}
		aria-pressed={tab === value}
		class="min-h-11 border-b-2 px-3 py-2.5 wide:min-h-0 wide:py-1.5 {tab === value
			? 'border-accent font-semibold text-fg'
			: 'border-transparent text-fg2 hover:text-fg'}">{label}</button
	>
{/snippet}

<div class="flex h-full flex-col bg-panel">
	<div class="flex items-center justify-between px-3 py-2">
		<span class="font-bold">Chat</span>
		<span class="text-xs text-fg2">
			{#if status !== 'connected'}
				<button
					onclick={() => connection?.reconnect()}
					class="flex min-h-11 items-center gap-1.5 rounded bg-field px-2 py-0.5 hover:bg-skel2 wide:min-h-0"
				>
					<span class="h-1.5 w-1.5 rounded-full {status === 'connecting' ? 'bg-fg3' : 'bg-danger'}"></span>
					{status === 'connecting' ? 'Connecting…' : 'Disconnected — reconnect'}
				</button>
			{:else}
				<button onclick={onhide} class="min-h-11 rounded bg-field px-3 py-2 hover:bg-skel2 wide:min-h-0 wide:px-2 wide:py-0.5">Hide chat</button>
			{/if}
		</span>
	</div>
	<div class="flex text-sm">
		{@render tabButton('all', 'All')}
		{@render tabButton('mods', 'Mods')}
	</div>
	<div class="relative min-h-0 flex-1">
		<div
			bind:this={scrollEl}
			onscroll={onScroll}
			role="log"
			aria-label="Chat messages"
			class="h-full space-y-1 overflow-y-auto px-3 py-2 text-sm"
		>
			{#each visibleMessages as message (message.id)}
				<div class="break-words">
					{#each message.badges.filter((b) => b in BADGES) as b (b)}
						<img
							src="https://static-cdn.jtvnw.net/badges/v1/{BADGES[b]}/1"
							alt={b}
							title={b}
							class="mr-1 inline-block h-[18px] w-[18px] align-middle"
						/>
					{/each}
					<span style:--c={message.color} class="uname font-semibold">{message.displayName}</span>
					<span
						class={message.isAction ? 'uname italic' : 'text-fg'}
						style:--c={message.isAction ? message.color : null}
						>{message.isAction ? '' : ':'}
						{#each toParts(message, thirdParty) as part}
							{#if 'emote' in part}
								<img src={part.url} alt={part.emote} title={part.emote} class="mx-0.5 inline-block h-7 align-middle" />
							{:else}{part.text}{/if}
						{/each}</span>
				</div>
			{/each}
		</div>
		{#if paused}
			<button
				onclick={scrollToLatest}
				class="absolute bottom-2 left-1/2 min-h-11 -translate-x-1/2 rounded bg-accent px-3 py-1 text-xs wide:min-h-0 font-bold text-page shadow hover:opacity-90"
			>
				Jump to latest
			</button>
		{/if}
	</div>
	<div class="flex items-center justify-end px-3 py-2 text-xs text-fg2">
		<span>Auto-scroll {paused ? 'paused' : 'on'}</span>
	</div>
</div>
