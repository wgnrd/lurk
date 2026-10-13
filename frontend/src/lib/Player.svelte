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
		theater = $bindable(false)
	}: { channel: string; quality?: string; theater?: boolean } = $props();

	let video: HTMLVideoElement;
	let container: HTMLDivElement;
	let showHelp = $state(false);
	let error = $state<string | null>(null);
	let retryTimeout: ReturnType<typeof setTimeout>;
	let qualities = $state<string[]>([]);

	function play() {
		error = null;
		video.src = `/stream/${channel}?quality=${quality}`;
		video.load();
		video.play()?.catch(() => {
			// autoplay can be blocked until the user interacts; controls remain usable
		});
	}

	// backs off 3s → 30s so an offline channel (e.g. a multiview tile) isn't hammered
	let retryDelay = 3000;

	function onVideoError() {
		error = `Stream unavailable — the channel may be offline. Retrying in ${retryDelay / 1000}s…`;
		retryTimeout = setTimeout(play, retryDelay);
		retryDelay = Math.min(retryDelay * 2, 30_000);
	}

	function onPlaying() {
		retryDelay = 3000;
	}

	function onQualityChange() {
		clearTimeout(retryTimeout);
		retryDelay = 3000;
		play();
	}

	const SHORTCUTS: [string, string][] = [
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

	function togglePip() {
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
		if (t.closest('input, select, textarea, [contenteditable]')) return;
		const key = e.key.toLowerCase();
		const actions: Record<string, () => void> = {
			' ': () => (video.paused ? video.play() : video.pause()),
			k: () => (video.paused ? video.play() : video.pause()),
			m: () => (video.muted = !video.muted),
			arrowup: () => (video.volume = Math.min(1, video.volume + 0.05)),
			arrowdown: () => (video.volume = Math.max(0, video.volume - 0.05)),
			f: () => (document.fullscreenElement ? document.exitFullscreen() : container.requestFullscreen()),
			t: () => (theater = !theater),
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
			loadQualities();
			return;
		}
		video.addEventListener('error', onVideoError);
		video.addEventListener('playing', onPlaying);
		loadQualities().then(() => {
			const preferred = auth.user?.default_quality;
			if (preferred && qualities.includes(preferred)) quality = preferred;
			play();
		});
	});

	onDestroy(() => {
		clearTimeout(retryTimeout);
		video.removeEventListener('error', onVideoError);
		video.removeEventListener('playing', onPlaying);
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

<div bind:this={container} class="relative h-full w-full bg-black">
	<video bind:this={video} autoplay controls class="h-full w-full"></video>
	<div class="absolute right-2 top-2 flex gap-1 text-xs text-neutral-200">
		<button onclick={togglePip} title="Picture-in-picture (i)" class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1">PiP</button>
		<button onclick={() => (showHelp = !showHelp)} title="Keyboard shortcuts (?)" class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1">?</button>
	{#if qualities.length > 0}
		<select
			bind:value={quality}
			onchange={onQualityChange}
			class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1"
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
				class="rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1"
			>
				<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<rect x="3" y="3" width="18" height="18" rx="2" /><path d="M15 3v18" />
				</svg>
			</button>
		{/if}
	</div>
	{#if showHelp}
		<div class="absolute inset-0 flex items-center justify-center bg-black/80 text-sm text-neutral-200" role="dialog">
			<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
				{#each SHORTCUTS as [k, d] (k)}
					<dt class="font-mono text-fg3">{k}</dt>
					<dd>{d}</dd>
				{/each}
			</dl>
		</div>
	{/if}
	{#if error}
		<div class="absolute inset-0 flex items-center justify-center bg-black/70 text-sm text-fg3">
			{error}
		</div>
	{/if}
</div>
