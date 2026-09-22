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
	let theme = $state(auth.user?.theme || 'auto');
	let saved = $state(false);
	let error = $state('');

	let initials = $derived((auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase());
	let name = $derived(auth.user?.email?.split('@')[0] ?? '');

	let toastTimeout: ReturnType<typeof setTimeout> | undefined;

	async function save() {
		if (!auth.user) return;
		clearTimeout(toastTimeout);
		try {
			await pb.collection('users').update(auth.user.id, { default_quality: defaultQuality, theme });
			saved = true;
			error = '';
		} catch {
			error = 'Could not save settings. Try again.';
			saved = false;
		}
		toastTimeout = setTimeout(() => ((saved = false), (error = '')), 3000);
	}
</script>

<div class="min-h-screen bg-page text-fg">
	<Header />

	{#if auth.isValid}
		<form onsubmit={(e) => (e.preventDefault(), save())} class="flex items-start">
			<aside class="w-64 shrink-0 self-stretch border-r-2 border-line">
				<div class="px-5 py-5">
					<h1 class="text-2xl font-black">Settings</h1>
					<p class="mt-1 text-xs text-fg2">Scoped to your account.</p>
				</div>
			</aside>

			<div class="min-w-0 flex-1">
				<div class="flex items-center gap-3 border-b-2 border-line2 px-8 py-4">
					<span
						class="flex h-10 w-10 items-center justify-center rounded bg-fg text-sm font-bold text-page"
						>{initials}</span
					>
					<div>
						<p class="font-black">{name}</p>
						{#if auth.user?.email}
							<p class="text-xs text-fg2">{auth.user.email}</p>
						{/if}
					</div>
					<button
						type="submit"
						class="ml-auto rounded bg-accent px-4 py-2 text-sm font-black text-page hover:opacity-90"
					>
						Save changes
					</button>
				</div>

				<div class="flex items-center gap-6 px-8 py-6">
					<div class="flex-1">
						<label for="default_quality" class="text-sm font-semibold">Default quality</label>
						<p class="mt-1 text-xs text-fg2">
							Used when a channel doesn't offer this exact rendition; falls back to best.
						</p>
					</div>
					<select
						id="default_quality"
						bind:value={defaultQuality}
						onchange={() => (saved = false)}
						class="min-w-40 rounded border border-line2 bg-field px-3 py-2 text-sm outline-none focus:border-line"
					>
						{#each qualities as q (q)}
							<option value={q}>{q}</option>
						{/each}
					</select>
				</div>

				<div class="flex items-center gap-6 px-8 py-6">
					<div class="flex-1">
						<label for="theme" class="text-sm font-semibold">Theme</label>
						<p class="mt-1 text-xs text-fg2">Catppuccin Latte (light) or Mocha (dark); auto follows your system.</p>
					</div>
					<select
						id="theme"
						bind:value={theme}
						onchange={() => {
							saved = false;
							// live preview; persisted on save
							if (theme === 'auto') delete document.documentElement.dataset.theme;
							else document.documentElement.dataset.theme = theme;
						}}
						class="min-w-40 rounded border border-line2 bg-field px-3 py-2 text-sm outline-none focus:border-line"
					>
						<option value="auto">Auto</option>
						<option value="light">Light (Latte)</option>
						<option value="dark">Dark (Mocha)</option>
					</select>
				</div>
			</div>
		</form>
	{:else}
		<p class="px-8 py-10 text-fg2">Log in to change your settings.</p>
	{/if}

	{#if saved}
		<div
			class="fixed bottom-6 right-6 flex items-center gap-2 rounded border-2 border-line bg-panel px-4 py-3 text-sm font-black shadow-lg"
		>
			<span class="h-2 w-2 rounded-full bg-accent"></span>
			Settings saved
		</div>
	{:else if error}
		<div
			class="fixed bottom-6 right-6 flex items-center gap-2 rounded border-2 border-danger bg-panel px-4 py-3 text-sm font-black text-danger shadow-lg"
		>
			<span class="h-2 w-2 rounded-full bg-accent"></span>
			{error}
		</div>
	{/if}
</div>
