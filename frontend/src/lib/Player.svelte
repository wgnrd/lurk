<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { auth } from '$lib/pocketbase.svelte';

	let {
		channel,
		quality = $bindable(auth.user?.default_quality || 'best')
	}: { channel: string; quality?: string } = $props();

	let video: HTMLVideoElement;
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

	function onVideoError() {
		const err = video.error;
		error = `Stream error ${err?.code ?? ''}: ${err?.message ?? 'unknown'}. Retrying…`;
		retryTimeout = setTimeout(play, 3000);
	}

	function onQualityChange() {
		clearTimeout(retryTimeout);
		play();
	}

	async function loadQualities() {
		const res = await fetch(`/qualities/${channel}`);
		if (res.ok) {
			const data = await res.json();
			qualities = data.qualities;
		}
	}

	onMount(() => {
		video.addEventListener('error', onVideoError);
		loadQualities().then(() => {
			const preferred = auth.user?.default_quality;
			if (preferred && qualities.includes(preferred)) quality = preferred;
			play();
		});
	});

	onDestroy(() => {
		clearTimeout(retryTimeout);
		video.removeEventListener('error', onVideoError);
		video.removeAttribute('src');
		video.load();
	});
</script>

<div class="relative h-full w-full bg-black">
	<video bind:this={video} autoplay controls class="h-full w-full"></video>
	{#if qualities.length > 0}
		<select
			bind:value={quality}
			onchange={onQualityChange}
			class="absolute right-2 top-2 rounded border border-neutral-700 bg-neutral-900/80 px-2 py-1 text-xs text-neutral-200"
		>
			{#each qualities as q (q)}
				<option value={q}>{q}</option>
			{/each}
		</select>
	{/if}
	{#if error}
		<div class="absolute inset-0 flex items-center justify-center bg-black/70 text-sm text-neutral-300">
			{error}
		</div>
	{/if}
</div>
