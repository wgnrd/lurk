<script lang="ts">
	import { pb, auth } from '$lib/pocketbase.svelte';
	import Header from '$lib/Header.svelte';

	// Actual per-channel quality names vary (e.g. "480p30" vs "480p60"); if a
	// channel doesn't have the picked one, the player falls back to "best".
	const qualities = [
		'best',
		'1080p60',
		'1080p30',
		'720p60',
		'720p30',
		'480p30',
		'360p30',
		'audio_only',
		'worst'
	];

	let defaultQuality = $state(auth.user?.default_quality || 'best');
	let saved = $state(false);
	let error = $state('');

	let initials = $derived((auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase());
	let name = $derived(auth.user?.email?.split('@')[0] ?? '');

	let toastTimeout: ReturnType<typeof setTimeout> | undefined;

	async function save() {
		if (!auth.user) return;
		clearTimeout(toastTimeout);
		try {
			await pb.collection('users').update(auth.user.id, { default_quality: defaultQuality });
			saved = true;
			error = '';
		} catch {
			error = 'Could not save settings. Try again.';
			saved = false;
		}
		toastTimeout = setTimeout(() => ((saved = false), (error = '')), 3000);
	}
</script>

<div class="min-h-screen bg-neutral-50 text-neutral-900">
	<Header />

	{#if auth.isValid}
		<form onsubmit={(e) => (e.preventDefault(), save())} class="flex items-start">
			<aside class="w-64 shrink-0 self-stretch border-r-2 border-neutral-900">
				<div class="border-b-2 border-neutral-200 px-5 py-5">
					<h1 class="text-2xl font-black">Settings</h1>
					<p class="mt-1 text-xs text-neutral-500">Scoped to your account.</p>
				</div>
				<nav class="py-2 text-sm font-black">
					<div class="border-l-4 border-red-600 bg-red-50 px-5 py-2 text-red-700">Playback</div>
				</nav>
			</aside>

			<div class="min-w-0 flex-1">
				<div class="flex items-center gap-3 border-b-2 border-neutral-200 px-8 py-4">
					<span
						class="flex h-10 w-10 items-center justify-center rounded bg-neutral-900 text-sm font-bold text-white"
						>{initials}</span
					>
					<div>
						<p class="font-black">{name}</p>
						{#if auth.user?.email}
							<p class="text-xs text-neutral-500">{auth.user.email}</p>
						{/if}
					</div>
					<button
						type="submit"
						class="ml-auto rounded bg-red-600 px-4 py-2 text-sm font-black text-white hover:opacity-90"
					>
						Save changes
					</button>
				</div>

				<div class="px-8 py-6">
					<div class="border-2 border-neutral-900 bg-white">
						<div class="border-b-2 border-neutral-900 px-6 py-4">
							<h2 class="text-xl font-black">Playback</h2>
						</div>
						<div class="flex items-center gap-6 border-t border-neutral-200 px-6 py-5 first:border-t-0">
							<div class="flex-1">
								<label for="default_quality" class="text-sm font-semibold">Default quality</label>
								<p class="mt-1 text-xs text-neutral-500">
									Used when a channel doesn't offer this exact rendition; falls back to best.
								</p>
							</div>
							<select
								id="default_quality"
								bind:value={defaultQuality}
								onchange={() => (saved = false)}
								class="min-w-40 rounded border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm outline-none focus:border-neutral-900"
							>
								{#each qualities as q (q)}
									<option value={q}>{q}</option>
								{/each}
							</select>
						</div>
					</div>
				</div>
			</div>
		</form>
	{:else}
		<p class="px-8 py-10 text-neutral-500">Log in to change your settings.</p>
	{/if}

	{#if saved}
		<div
			class="fixed bottom-6 right-6 flex items-center gap-2 rounded border-2 border-neutral-900 bg-white px-4 py-3 text-sm font-black shadow-lg"
		>
			<span class="h-2 w-2 rounded-full bg-red-600"></span>
			Settings saved
		</div>
	{:else if error}
		<div
			class="fixed bottom-6 right-6 flex items-center gap-2 rounded border-2 border-red-600 bg-white px-4 py-3 text-sm font-black text-red-700 shadow-lg"
		>
			<span class="h-2 w-2 rounded-full bg-red-600"></span>
			{error}
		</div>
	{/if}
</div>
