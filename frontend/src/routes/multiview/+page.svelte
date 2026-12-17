<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Header from '$lib/Header.svelte';
	import Player from '$lib/Player.svelte';
	import { channelFrom } from '$lib/format';
	import { fetchMeta } from '$lib/meta';

	// every tile is its own streamlink + ffmpeg process on the viewer's box
	const MAX = 9;

	// same parsing as typed input, so a hand-edited or shared ?channels= can't produce broken tiles
	let channels = $derived(
		[
			...new Set(
				(page.url.searchParams.get('channels') ?? '').split(',').map(channelFrom).filter(Boolean)
			)
		].slice(0, MAX)
	);

	let inputValue = $state('');
	let hint = $state('');
	let input: HTMLInputElement;

	// set via effect (not <svelte:head>) so leaving the page restores the default title
	$effect(() => {
		document.title = 'Multi-view · streamwatch';
		return () => (document.title = 'streamwatch');
	});

	function setChannels(next: string[]) {
		return goto(next.length ? `/multiview?channels=${next.join(',')}` : '/multiview', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	function addChannel() {
		const channel = channelFrom(inputValue);
		if (!channel)
			hint = inputValue.trim() ? "That isn't a channel name or twitch.tv link." : '';
		else if (channels.includes(channel)) hint = `${channel} is already in the multi-view.`;
		else if (channels.length >= MAX) hint = `Multi-view holds up to ${MAX} channels. Remove one first.`;
		else {
			hint = '';
			inputValue = '';
			setChannels([...channels, channel]);
		}
	}

	async function removeChannel(channel: string) {
		hint = '';
		await setChannels(channels.filter((c) => c !== channel));
		// the pressed button is gone with its tile; the add field is the next stable control
		await tick();
		input?.focus();
	}

	// undefined = checking; 'unknown' = meta failed, so the player tries and reports on its own
	let status = $state<Record<string, 'live' | 'offline' | 'missing' | 'unknown'>>({});

	async function check(channel: string) {
		const result = await fetchMeta(channel);
		if (result.kind === 'ok') {
			const { meta } = result;
			status[channel] = meta.channel_not_found ? 'missing' : meta.is_live ? 'live' : 'offline';
			return;
		}
		status[channel] ??= 'unknown';
	}

	$effect(() => {
		for (const c of channels) if (!untrack(() => status[c])) check(c);
	});

	// offline tiles start playing when the channel goes live; live ones fall back to the card when it ends
	$effect(() => {
		const poll = setInterval(() => channels.forEach(check), 60_000);
		return () => clearInterval(poll);
	});

	// at `wide`, a grid that stays as square as possible and fits the viewport; stacked is one column
	let cols = $derived(Math.ceil(Math.sqrt(channels.length || 1)));
	let rows = $derived(Math.ceil(channels.length / cols));
</script>

<div class="flex h-dvh flex-col bg-page text-fg">
	<Header />
	<main class="flex min-h-0 flex-1 flex-col">
		<div
			class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line2 bg-panel px-4 py-3 sm:px-8"
		>
			<h1 class="font-bold">Multi-view</h1>
			<form
				onsubmit={(e) => (e.preventDefault(), addChannel())}
				class="flex min-w-0 flex-1 gap-2 sm:max-w-md"
			>
				<input
					bind:this={input}
					bind:value={inputValue}
					oninput={() => (hint = '')}
					aria-invalid={!!hint}
					aria-describedby="add-hint"
					placeholder="Channel name or twitch.tv URL"
					aria-label="Channel name or twitch.tv URL"
					autocomplete="off"
					spellcheck="false"
					class="min-h-11 min-w-0 flex-1 rounded border bg-field px-3 py-1.5 text-base outline-none sm:min-h-0 sm:text-sm {hint
						? 'border-danger'
						: 'border-line2 focus:border-line'}"
				/>
				<button
					type="submit"
					class="min-h-11 rounded bg-accent px-3 py-1.5 text-sm font-bold text-page hover:opacity-90 sm:min-h-0"
				>
					Add
				</button>
			</form>
			<!-- fg text with a danger dot: danger text on Mantle is 4.46:1 in light -->
			<p id="add-hint" aria-live="polite" class="flex items-center gap-2 text-sm {hint ? '' : 'sr-only left-0'}">
				{#if hint}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-danger"></span>{hint}{/if}
			</p>
		</div>

		{#if channels.length === 0}
			<div class="flex flex-1 flex-col items-center justify-center gap-1 px-4 text-center text-sm text-fg2">
				<p>Add a channel above to start a multi-view.</p>
				<p>Up to {MAX} play at once. Only the first starts with sound.</p>
			</div>
		{:else}
			<div
				class="grid min-h-0 flex-1 auto-rows-max content-start gap-1 overflow-y-auto bg-black p-1 wide:grid-cols-[repeat(var(--cols),minmax(0,1fr))] wide:grid-rows-[repeat(var(--rows),minmax(0,1fr))] wide:overflow-hidden"
				style:--cols={cols}
				style:--rows={rows}
			>
				{#each channels as channel, i (channel)}
					<!-- the group name tells the tiles' identical PiP / help / quality controls apart -->
					<div
						role="group"
						aria-label={channel}
						class="relative aspect-video min-h-0 min-w-0 overflow-hidden wide:aspect-auto"
					>
						{#if status[channel] === 'live' || status[channel] === 'unknown'}
							<Player {channel} tile muted={i > 0} />
						{:else}
							<div class="flex h-full items-center justify-center text-sm text-neutral-400">
								{status[channel] === 'offline'
									? 'Offline'
									: status[channel] === 'missing'
										? 'Channel not found'
										: 'Starting stream…'}
							</div>
						{/if}
						<div class="absolute left-2 top-2 z-20 flex items-center gap-1">
							<span class="max-w-28 truncate rounded bg-black/70 px-2 py-1 text-xs font-bold text-white"
								>{channel}</span
							>
							<button
								onclick={() => removeChannel(channel)}
								aria-label="Remove {channel}"
								title="Remove {channel}"
								class="flex min-h-11 min-w-11 items-center justify-center rounded border border-neutral-700 bg-neutral-900/80 text-neutral-200 hover:bg-neutral-800 wide:min-h-0 wide:min-w-0 wide:p-1"
							>
								<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
									<path d="M18 6 6 18M6 6l12 12" />
								</svg>
							</button>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</main>
</div>
