<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { loadThirdPartyEmotes, toParts, type EmoteMap } from './emotes';
	import { connectChat, MAX_MESSAGES, type ChatMessage, type ChatConnection, type ChatStatus } from './chat';

	let { channel }: { channel: string } = $props();

	let messages = $state<ChatMessage[]>([]);
	let timestamps: number[] = [];
	let msgRate = $state(0);
	let scrollEl: HTMLDivElement;
	let paused = $state(false);
	let status = $state<ChatStatus>('connecting');
	let connection: ChatConnection | null = null;
	let thirdParty = $state<EmoteMap>(new Map());
	let emotesRequested = false;
	let tab = $state<'all' | 'mentions' | 'mods'>('all');

	let visibleMessages = $derived(
		tab === 'mentions'
			? messages.filter((m) => m.text.includes('@'))
			: tab === 'mods'
				? messages.filter((m) => m.isMod)
				: messages
	);

	onMount(() => {
		connection = connectChat(
			channel,
			async (message) => {
				if (!emotesRequested && message.roomId) {
					emotesRequested = true;
					loadThirdPartyEmotes(message.roomId).then((m) => (thirdParty = m));
				}
				messages.push(message);
				if (messages.length > MAX_MESSAGES) {
					messages = messages.slice(messages.length - MAX_MESSAGES);
				}
				timestamps.push(Date.now());
				if (!paused) {
					await tick();
					scrollEl?.scrollTo({ top: scrollEl.scrollHeight });
				}
			},
			(newStatus) => (status = newStatus)
		);
		const rateInterval = setInterval(() => {
			const cutoff = Date.now() - 5000;
			timestamps = timestamps.filter((t) => t > cutoff);
			msgRate = Math.round(timestamps.length / 5);
		}, 1000);
		return () => clearInterval(rateInterval);
	});

	onDestroy(() => {
		connection?.disconnect();
	});
</script>

{#snippet tabButton(value: typeof tab, label: string)}
	<button
		onclick={() => (tab = value)}
		class="px-3 py-1.5 {tab === value
			? 'border-b-2 border-red-600 font-semibold text-neutral-900'
			: 'text-neutral-500 hover:text-neutral-700'}">{label}</button
	>
{/snippet}

<div class="flex h-full flex-col bg-white">
	<div class="flex items-center justify-between border-b-2 border-neutral-900 px-3 py-2">
		<span class="font-bold">Chat</span>
		<span class="text-xs text-neutral-500">
			{#if status !== 'connected'}
				<button
					onclick={() => connection?.reconnect()}
					class="flex items-center gap-1.5 rounded bg-neutral-100 px-2 py-0.5 hover:bg-neutral-200"
				>
					<span class="h-1.5 w-1.5 rounded-full {status === 'connecting' ? 'bg-yellow-500' : 'bg-red-500'}"></span>
					{status === 'connecting' ? 'Connecting…' : 'Disconnected — reconnect'}
				</button>
			{:else}
				{msgRate} msg/s
			{/if}
		</span>
	</div>
	<div class="flex border-b-2 border-neutral-900 text-sm">
		{@render tabButton('all', 'All')}
		{@render tabButton('mentions', 'Mentions')}
		{@render tabButton('mods', 'Mods')}
	</div>
	<div
		bind:this={scrollEl}
		onmouseenter={() => (paused = true)}
		onmouseleave={() => (paused = false)}
		role="log"
		class="flex-1 space-y-1 overflow-y-auto px-3 py-2 text-sm"
	>
		{#each visibleMessages as message (message.id)}
			<div class="break-words">
				<span style="color: {message.color}" class="font-semibold">{message.displayName}</span>
				<span class="text-neutral-900">:
					{#each toParts(message, thirdParty) as part}
						{#if 'emote' in part}
							<img src={part.url} alt={part.emote} title={part.emote} loading="lazy" class="mx-0.5 inline-block h-7 align-middle" />
						{:else}{part.text}{/if}
					{/each}</span>
			</div>
		{/each}
	</div>
	<div class="flex items-center justify-between border-t-2 border-neutral-900 px-3 py-1.5 text-xs text-neutral-500">
		<span class="flex items-center gap-1.5">
			<span class="h-1.5 w-1.5 rounded-full bg-neutral-400"></span>
			Read-only relay
		</span>
		<span>Auto-scroll {paused ? 'off' : 'on'}</span>
	</div>
</div>
