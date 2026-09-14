<script lang="ts">
	import { onDestroy, onMount } from 'svelte';

	let { channel }: { channel: string } = $props();

	let video: HTMLVideoElement;
	let error = $state<string | null>(null);
	let retryTimeout: ReturnType<typeof setTimeout>;

	function play() {
		error = null;
		video.src = `/stream/${channel}`;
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

	onMount(() => {
		video.addEventListener('error', onVideoError);
		play();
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
	{#if error}
		<div class="absolute inset-0 flex items-center justify-center bg-black/70 text-sm text-neutral-300">
			{error}
		</div>
	{/if}
</div>
