<script lang="ts">
	import type { Snippet } from 'svelte';

	// Shared shell for sign-in and sign-up: lavender greeting panel beside the page's form.
	let {
		greeting,
		blurb,
		heading,
		children,
		footer
	}: {
		/** Poster-size line in the panel; the lavender full stop is added here. */
		greeting: string;
		blurb: string;
		heading: string;
		/** The page's form. */
		children: Snippet;
		/** Link to the other auth page, under the form. */
		footer: Snippet;
	} = $props();
</script>

<!-- minmax(0,1fr): on one column, the track must not grow to the inputs' intrinsic width under large text -->
<main
	class="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] bg-page text-fg md:grid-cols-[5fr_6fr] md:grid-rows-none"
>
	<div class="panel flex flex-col justify-between gap-4 bg-accent px-6 py-8 text-page sm:px-10 md:gap-10 md:py-12">
		<a href="/" class="self-start text-xl font-black tracking-tight lowercase">streamwatch.</a>
		<div>
			<p class="mark">{greeting}<span class="dot">.</span></p>
			<p class="mt-4 max-w-sm text-base font-medium md:mt-6 md:text-lg">{blurb}</p>
		</div>
	</div>
	<div class="flex items-start px-6 py-10 sm:px-10 md:items-center md:py-12">
		<div class="mx-auto w-full max-w-sm">
			<h1 class="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h1>
			{@render children()}
			<div class="mt-6 border-t border-line2 pt-5">
				<p class="text-sm text-fg2">{@render footer()}</p>
			</div>
		</div>
	</div>
</main>

<style>
	.panel {
		container-type: inline-size;
	}
	/* the page's greeting at poster size, scaled to the panel; smaller in the short band on narrow screens */
	.mark {
		font-size: clamp(2rem, calc(100cqi / 6), 6rem);
		font-weight: 900;
		line-height: 0.95;
		letter-spacing: -0.04em;
		text-wrap: balance;
	}
	.dot {
		opacity: 0.45;
	}
</style>
