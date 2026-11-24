<script lang="ts" module>
	let orphan: { v: HTMLVideoElement; channel: string } | null = null;

	function destroyVideo(v: HTMLVideoElement) {
		v.removeAttribute('src');
		v.load();
		v.remove();
	}
</script>

<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/pocketbase.svelte';

	let {
		channel,
		quality = $bindable(auth.user?.default_quality || 'best'),
		theater = $bindable(false),
		// one of several players (multiview): shortcuts act only while focus is inside this player, no theater
		tile = false,
		// start muted (read once on mount; the native controls take over after that)
		muted = false
	}: { channel: string; quality?: string; theater?: boolean; tile?: boolean; muted?: boolean } = $props();

	let video: HTMLVideoElement;
	let container: HTMLDivElement;
	let showHelp = $state(false);
	let dlg = $state<HTMLDialogElement>();
	// native modal <dialog>: focus trap, inert page, Esc, focus return
	$effect(() => {
		if (!dlg) return;
		if (showHelp && !dlg.open) dlg.showModal();
		else if (!showHelp && dlg.open) dlg.close();
	});
	let error = $state(false);
	let loading = $state(true);
	let retryIn = $state(0);
	let elapsed = $state(0);
	let ticker: ReturnType<typeof setInterval>;
	let retryTimeout: ReturnType<typeof setTimeout>;
	let qualities = $state<string[]>([]);

	function play() {
		// the qualities fetch can resolve after this player was removed (multiview tile, channel switch)
		if (!video) return;
		error = false;
		loading = true;
		elapsed = 0;
		clearInterval(ticker);
		ticker = setInterval(() => elapsed++, 1000);
		video.src = `/stream/${channel}?quality=${quality}`;
		video.load();
		video.play()?.catch(() => {
			// autoplay can be blocked until the user interacts; controls remain usable
		});
	}

	// backs off 3s → 30s so an offline channel (e.g. a multiview tile) isn't hammered
	let retryDelay = 3000;

	function onVideoError() {
		error = true;
		clearInterval(ticker);
		retryIn = retryDelay / 1000;
		retryTimeout = setTimeout(play, retryDelay);
		retryDelay = Math.min(retryDelay * 2, 30_000);
	}

	function onPlaying() {
		retryDelay = 3000;
		loading = false;
		clearInterval(ticker);
	}

	function retryNow() {
		clearTimeout(retryTimeout);
		retryDelay = 3000;
		play();
	}

	function onQualityChange() {
		clearTimeout(retryTimeout);
		retryDelay = 3000;
		play();
	}

	const ALL_SHORTCUTS: [string, string][] = [
		['Space / k', 'Play / pause'],
		['m', 'Mute'],
		['↑ / ↓', 'Volume'],
		['f', 'Fullscreen'],
		['t', 'Theater mode (hide chat)'],
		['i', 'Picture-in-picture'],
		['l', 'Jump to live'],
		['[ / ]', 'Lower / higher quality'],
		['?', 'This help']
	];
	let SHORTCUTS = $derived(tile ? ALL_SHORTCUTS.filter(([k]) => k !== 't') : ALL_SHORTCUTS);

	function togglePip() {
		if (error || loading) return;
		if (document.pictureInPictureElement) document.exitPictureInPicture();
		else video.requestPictureInPicture?.().catch(() => {});
	}

	// streamlink lists qualities worst-to-best and appends the "best"/"worst" aliases
	function stepQuality(dir: 1 | -1) {
		const real = qualities.filter((q) => q !== 'best' && q !== 'worst');
		let i = real.indexOf(quality);
		if (i === -1) i = quality === 'worst' ? 0 : real.length - 1;
		const next = real[i + dir];
		if (!next) return;
		quality = next;
		onQualityChange();
	}

	function onKeydown(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (tile && !container.contains(t)) return;
		if (t.closest('input, select, textarea, [contenteditable]')) return;
		// Space must still activate a focused button, link or disclosure
		if (e.key === ' ' && t.closest('button, a, summary, [role=button]')) return;
		const key = e.key.toLowerCase();
		const actions: Record<string, () => void> = {
			' ': () => (video.paused ? video.play() : video.pause()),
			k: () => (video.paused ? video.play() : video.pause()),
			m: () => (video.muted = !video.muted),
			arrowup: () => (video.volume = Math.min(1, video.volume + 0.05)),
			arrowdown: () => (video.volume = Math.max(0, video.volume - 0.05)),
			f: () => (document.fullscreenElement ? document.exitFullscreen() : container.requestFullscreen()),
			t: () => !tile && (theater = !theater),
			i: togglePip,
			l: () => video.buffered.length && (video.currentTime = video.buffered.end(video.buffered.length - 1)),
			'[': () => stepQuality(-1),
			']': () => stepQuality(1),
			'?': () => (showHelp = !showHelp),
			escape: () => (showHelp = false)
		};
		const action = actions[key];
		if (!action) return;
		e.preventDefault();
		action();
	}

	async function loadQualities() {
		const res = await fetch(`/qualities/${channel}`);
		if (res.ok) {
			const data = await res.json();
			qualities = data.qualities;
		}
	}

	onMount(() => {
		const stale = document.pictureInPictureElement as HTMLVideoElement | null;
		if (stale) {
			stale.dataset.replaced = '1';
			document.exitPictureInPicture().catch(() => {});
		}
		if (orphan?.channel === channel) {
			// reuse the stream that was playing in PiP instead of reloading it
			const o = orphan.v;
			orphan = null;
			o.style.cssText = '';
			video.replaceWith(o);
			video = o;
			video.addEventListener('error', onVideoError);
			video.addEventListener('playing', onPlaying);
			video.addEventListener('loadeddata', onPlaying);
			// already playing: its playing/loadeddata events fired before the swap
			loading = false;
			loadQualities();
			return;
		}
		video.addEventListener('error', onVideoError);
		video.addEventListener('playing', onPlaying);
		video.addEventListener('loadeddata', onPlaying);
		video.muted = muted;
		loadQualities().then(() => {
			const preferred = auth.user?.default_quality;
			if (preferred && qualities.includes(preferred)) quality = preferred;
			play();
		});
	});

	onDestroy(() => {
		clearTimeout(retryTimeout);
		clearInterval(ticker);
		video.removeEventListener('error', onVideoError);
		video.removeEventListener('playing', onPlaying);
		video.removeEventListener('loadeddata', onPlaying);
		if (document.pictureInPictureElement === video) {
			// keep the stream alive in the PiP window after leaving the page; tear down when it closes
			const v = video;
			v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
			document.body.appendChild(v);
			v.addEventListener(
				'leavepictureinpicture',
				() => {
					const wasPaused = v.paused;
					// ponytail: "back to tab" has no event; a video still playing after the leave is the best signal
					setTimeout(() => {
						if (!v.dataset.replaced && !wasPaused) {
							orphan = { v, channel };
							goto(`/${channel}`);
							setTimeout(() => orphan?.v === v && ((orphan = null), destroyVideo(v)), 5000);
						} else destroyVideo(v);
					}, 300);
				},
				{ once: true }
			);
			return;
		}
		video.removeAttribute('src');
		video.load();
	});
</script>

<svelte:window onkeydown={onKeydown} />

<!-- persistent live region: announces on change only (retryIn updates per retry, not per second) -->
<div class="sr-only" role="status" aria-live="polite">
	{tile && (error || loading) ? `${channel}: ` : ''}{error ? `Can't reach the stream. Retrying in ${retryIn} seconds.` : loading ? 'Starting stream' : ''}
</div>

<div bind:this={container} class="relative h-full w-full bg-black">
	<video bind:this={video} autoplay controls={!error} class="h-full w-full" class:invisible={error}></video>
	<div class="absolute right-2 top-2 z-10 flex gap-1 text-xs text-neutral-200">
		<button onclick={togglePip} disabled={error || loading} title="Picture-in-picture (i)" class="disabled:opacity-40 rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1 min-h-11 min-w-11 wide:min-h-0 wide:min-w-0">PiP</button>
		<button onclick={() => (showHelp = !showHelp)} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts" class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1 min-h-11 min-w-11 wide:min-h-0 wide:min-w-0">?</button>
	{#if qualities.length > 0}
		<select
			bind:value={quality}
			onchange={onQualityChange}
			aria-label="Quality"
			class="max-w-24 rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1 min-h-11 wide:max-w-none wide:min-h-0"
		>
			{#each qualities as q (q)}
				<option value={q}>{q}</option>
			{/each}
		</select>
	{/if}
		{#if theater}
			<button
				onclick={() => (theater = false)}
				title="Show chat (t)"
				aria-label="Show chat"
				class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1 min-h-11 min-w-11 wide:min-h-0 wide:min-w-0"
			>
				<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<rect x="3" y="3" width="18" height="18" rx="2" /><path d="M15 3v18" />
				</svg>
			</button>
		{/if}
	</div>
	<dialog
		bind:this={dlg}
		onclose={() => (showHelp = false)}
		onclick={(e) => e.target === dlg && dlg?.close()}
		aria-label="Keyboard shortcuts"
		class="m-0 h-full max-h-none w-full max-w-none flex-col items-center justify-center gap-4 bg-transparent text-sm text-neutral-200 backdrop:bg-black/80 open:flex"
	>
		<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
			{#each SHORTCUTS as [k, d] (k)}
				<dt class="font-mono text-neutral-400">{k}</dt>
				<dd>{d}</dd>
			{/each}
		</dl>
		<button autofocus onclick={() => dlg?.close()} class="rounded border border-neutral-600 px-4 py-2">Close</button>
	</dialog>
	{#if error}
		<div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black px-6 text-center text-sm text-neutral-300">
			<p class="text-base font-semibold text-neutral-100">Can't reach the stream</p>
			<!-- a tile is too short for the explanation; keep the countdown -->
			<p class="max-w-sm">{#if !tile}The channel may be offline, or your streamwatch backend may be down.{' '}{/if}Retrying in {retryIn}s.</p>
			<button onclick={retryNow} class="min-h-11 rounded border border-neutral-600 px-4 py-2 text-neutral-100 hover:bg-neutral-800">Retry now</button>
		</div>
	{:else if loading}
		<div class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-400">{elapsed >= 5 ? `Connecting to Twitch… ${elapsed}s` : 'Starting stream…'}</div>
	{/if}
</div>
