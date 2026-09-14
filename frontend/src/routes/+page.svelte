<script lang="ts">
	import { goto } from '$app/navigation';

	let inputValue = $state('');

	function watch() {
		const trimmed = inputValue.trim().toLowerCase();
		if (trimmed) goto(`/${trimmed}`);
	}
</script>

<div class="flex h-screen flex-col items-center justify-center gap-6 px-4">
	<h1 class="text-4xl font-bold text-twitch">streamwatch</h1>
	<p class="text-neutral-400">Watch any Twitch stream. No account, no tracking, no ads.</p>
	<form onsubmit={(e) => (e.preventDefault(), watch())} class="flex w-full max-w-sm gap-2">
		<input
			bind:value={inputValue}
			placeholder="channel name"
			class="flex-1 rounded border border-neutral-700 bg-neutral-900 px-3 py-2 outline-none focus:border-twitch"
		/>
		<button
			type="submit"
			class="rounded bg-twitch px-4 py-2 font-semibold text-white hover:opacity-90"
		>
			Watch
		</button>
	</form>
</div>
