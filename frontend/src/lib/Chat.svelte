<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { connectChat, MAX_MESSAGES, type ChatMessage, type ChatConnection, type ChatStatus } from './chat';

	let { channel }: { channel: string } = $props();

	let messages = $state<ChatMessage[]>([]);
	let scrollEl: HTMLDivElement;
	let paused = $state(false);
	let status = $state<ChatStatus>('connecting');
	let connection: ChatConnection | null = null;

	onMount(() => {
		connection = connectChat(
			channel,
			async (message) => {
				messages.push(message);
				if (messages.length > MAX_MESSAGES) {
					messages = messages.slice(messages.length - MAX_MESSAGES);
				}
				if (!paused) {
					await tick();
					scrollEl?.scrollTo({ top: scrollEl.scrollHeight });
				}
			},
			(newStatus) => (status = newStatus)
		);
	});

	onDestroy(() => {
		connection?.disconnect();
	});
</script>

<div class="flex h-full flex-col border-l border-neutral-800 bg-neutral-900">
	<div class="flex items-center justify-between border-b border-neutral-800 px-3 py-2 text-sm font-semibold text-neutral-300">
		<span>Chat</span>
		{#if status !== 'connected'}
			<button
				onclick={() => connection?.reconnect()}
				class="flex items-center gap-1.5 rounded bg-neutral-800 px-2 py-0.5 text-xs font-normal text-neutral-300 hover:bg-neutral-700"
			>
				<span class="h-1.5 w-1.5 rounded-full {status === 'connecting' ? 'bg-yellow-500' : 'bg-red-500'}"></span>
				{status === 'connecting' ? 'Connecting…' : 'Disconnected — reconnect'}
			</button>
		{/if}
	</div>
	<div
		bind:this={scrollEl}
		onmouseenter={() => (paused = true)}
		onmouseleave={() => (paused = false)}
		role="log"
		class="flex-1 space-y-1 overflow-y-auto px-3 py-2 text-sm"
	>
		{#each messages as message (message.id)}
			<div class="break-words">
				<span style="color: {message.color}" class="font-semibold">{message.displayName}</span>
				<span class="text-neutral-100">: {message.text}</span>
			</div>
		{/each}
	</div>
</div>
