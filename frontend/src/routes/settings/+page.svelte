<script lang="ts">
	import { pb, auth } from '$lib/pocketbase.svelte';

	const qualities = ['best', '1080p60', '1080p', '720p60', '720p', '480p', '360p', 'worst'];

	let defaultQuality = $state(auth.user?.default_quality || 'best');
	let saved = $state(false);

	async function save() {
		if (!auth.user) return;
		await pb.collection('users').update(auth.user.id, { default_quality: defaultQuality });
		saved = true;
	}
</script>

<div class="flex min-h-screen flex-col items-center gap-4 px-4 py-16">
	<h1 class="text-2xl font-bold text-twitch">Settings</h1>
	{#if auth.isValid}
		<form
			onsubmit={(e) => (e.preventDefault(), save())}
			class="flex w-full max-w-sm flex-col gap-2"
		>
			<label class="text-sm text-neutral-400" for="default_quality">Default stream quality</label>
			<select
				id="default_quality"
				bind:value={defaultQuality}
				onchange={() => (saved = false)}
				class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 outline-none focus:border-twitch"
			>
				{#each qualities as q (q)}
					<option value={q}>{q}</option>
				{/each}
			</select>
			<button
				type="submit"
				class="rounded bg-twitch px-4 py-2 font-semibold text-white hover:opacity-90"
			>
				Save
			</button>
			{#if saved}
				<p class="text-sm text-neutral-400">Saved.</p>
			{/if}
		</form>
	{:else}
		<p class="text-neutral-400">Log in to change your settings.</p>
	{/if}
</div>
