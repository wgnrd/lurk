<script lang="ts">
	import { onDestroy, onMount } from 'svelte';

	interface Meta {
		is_live: boolean;
		title: string | null;
		game: string | null;
		viewers: number | null;
		thumbnail_url: string | null;
		channel_not_found: boolean;
	}

	let { channel }: { channel: string } = $props();

	let meta = $state<Meta | null>(null);
	let interval: ReturnType<typeof setInterval>;

	async function refresh() {
		const res = await fetch(`/meta/${channel}`);
		if (res.ok) meta = await res.json();
	}

	onMount(() => {
		refresh();
		interval = setInterval(refresh, 60_000);
	});

	onDestroy(() => clearInterval(interval));
</script>

<div class="flex items-center gap-3 border-b border-neutral-800 bg-neutral-900 px-4 py-3">
	<span class="text-lg font-bold text-twitch">streamwatch</span>
	{#if meta?.thumbnail_url}
		<img src={meta.thumbnail_url} alt={channel} class="h-10 w-10 rounded-full" />
	{/if}
	<div class="min-w-0 flex-1">
		<div class="flex items-center gap-2">
			<span class="font-semibold">{channel}</span>
			{#if meta?.is_live}
				<span class="rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase">Live</span>
			{/if}
		</div>
		{#if meta?.is_live}
			<div class="truncate text-sm text-neutral-400">
				{meta.title} · {meta.game ?? 'No category'} · {meta.viewers?.toLocaleString()} viewers
			</div>
		{:else if meta?.channel_not_found}
			<div class="text-sm text-neutral-500">Channel not found</div>
		{:else}
			<div class="text-sm text-neutral-500">Offline</div>
		{/if}
	</div>
</div>
