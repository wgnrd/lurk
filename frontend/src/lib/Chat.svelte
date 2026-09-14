<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { connectChat, MAX_MESSAGES, type ChatMessage } from './chat';

	let { channel }: { channel: string } = $props();

	let messages = $state<ChatMessage[]>([]);
	let scrollEl: HTMLDivElement;
	let paused = $state(false);
	let disconnect: (() => void) | null = null;

	onMount(() => {
		disconnect = connectChat(channel, async (message) => {
			messages.push(message);
			if (messages.length > MAX_MESSAGES) {
				messages = messages.slice(messages.length - MAX_MESSAGES);
			}
			if (!paused) {
				await tick();
				scrollEl?.scrollTo({ top: scrollEl.scrollHeight });
			}
		});
	});

	onDestroy(() => {
		disconnect?.();
	});
</script>

<div class="flex h-full flex-col border-l border-neutral-800 bg-neutral-900">
	<div class="border-b border-neutral-800 px-3 py-2 text-sm font-semibold text-neutral-300">Chat</div>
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
