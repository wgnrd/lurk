<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Header from '$lib/Header.svelte';
	import Player from '$lib/Player.svelte';

	let channels = $derived(
		(page.url.searchParams.get('channels') ?? '')
			.split(',')
			.map((c) => c.trim().toLowerCase())
			.filter(Boolean)
	);

	let inputValue = $state('');

	function setChannels(next: string[]) {
		const unique = [...new Set(next)];
		goto(unique.length ? `/multiview?channels=${unique.join(',')}` : '/multiview', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	function addChannel() {
		const trimmed = inputValue.trim().toLowerCase();
		if (trimmed) setChannels([...channels, trimmed]);
		inputValue = '';
	}

	function removeChannel(channel: string) {
		setChannels(channels.filter((c) => c !== channel));
	}

	// grid dims that stay as square as possible for the current tile count
	let cols = $derived(Math.ceil(Math.sqrt(channels.length || 1)));
</script>

<div class="flex h-screen flex-col bg-page text-fg">
	<Header />
	<div class="flex items-center gap-3 border-b-2 border-line bg-panel px-4 py-3">
		<h1 class="font-bold">Multi-view</h1>
		<form onsubmit={(e) => (e.preventDefault(), addChannel())} class="flex gap-2">
			<input
				bind:value={inputValue}
				placeholder="Add channel"
				class="rounded border border-line2 bg-field px-3 py-1.5 text-sm outline-none focus:border-line2"
			/>
			<button type="submit" class="rounded bg-accent px-3 py-1.5 text-sm font-bold text-page hover:opacity-90">
				Add
			</button>
		</form>
	</div>

	{#if channels.length === 0}
		<div class="flex flex-1 items-center justify-center text-fg3">
			Add a channel above to start a multi-view.
		</div>
	{:else}
		<div
			class="grid flex-1 gap-1 overflow-auto bg-black p-1"
			style="grid-template-columns: repeat({cols}, minmax(0, 1fr));"
		>
			{#each channels as channel (channel)}
				<div class="relative aspect-video min-h-0 min-w-0">
					<Player {channel} />
					<div class="pointer-events-none absolute left-2 top-2 flex items-center gap-2">
						<span class="rounded bg-black/70 px-2 py-1 text-xs font-bold text-white">{channel}</span>
					</div>
					<button
						onclick={() => removeChannel(channel)}
						title="Remove {channel}"
						class="absolute right-2 top-2 z-20 rounded bg-black/70 px-2 py-1 text-xs text-white hover:bg-danger"
					>
						✕
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>
