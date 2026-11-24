<script lang="ts">
	import { pb, auth } from '$lib/pocketbase.svelte';
	import Header from '$lib/Header.svelte';
	import { suggestedColors, nextColor, requestNotificationPermission } from '$lib/format';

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
	let chatCollapsed = $state(!!auth.user?.chat_collapsed);
	let liveNotifications = $state(!!auth.user?.live_notifications);
	let thirdPartyEmotes = $state(!!auth.user?.third_party_emotes);
	let saved = $state(false);
	let error = $state('');

	let initials = $derived((auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase());
	let name = $derived(auth.user?.email?.split('@')[0] ?? '');

	type Label = { id: string; name: string; color: string };
	let labels = $state<Label[]>([]);

	$effect(() => {
		if (auth.user)
			pb.collection('labels')
				.getFullList<Label>({ sort: 'name' })
				.then((list) => (labels = list));
	});

	async function addLabel() {
		if (!auth.user) return;
		const label = await pb
			.collection('labels')
			.create<Label>({ user: auth.user.id, name: 'New label', color: nextColor(labels) });
		labels.push(label);
	}

	async function updateLabel(label: Label) {
		if (!label.name.trim()) return;
		await pb.collection('labels').update(label.id, { name: label.name.trim(), color: label.color });
	}

	async function deleteLabel(label: Label) {
		await pb.collection('labels').delete(label.id);
		labels = labels.filter((l) => l.id !== label.id);
	}

	let toastTimeout: ReturnType<typeof setTimeout> | undefined;

	async function save() {
		if (!auth.user) return;
		clearTimeout(toastTimeout);
		try {
			await pb.collection('users').update(auth.user.id, {
				default_quality: defaultQuality,
				theme,
				chat_collapsed: chatCollapsed,
				live_notifications: liveNotifications,
				third_party_emotes: thirdPartyEmotes
			});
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

				<div class="flex items-center gap-6 px-8 py-6">
					<div class="flex-1">
						<label for="chat_collapsed" class="text-sm font-semibold">Collapse chat by default</label>
						<p class="mt-1 text-xs text-fg2">
							Start channel pages with chat hidden; toggle it any time from the channel view.
						</p>
					</div>
					<input
						id="chat_collapsed"
						type="checkbox"
						bind:checked={chatCollapsed}
						onchange={() => (saved = false)}
						class="h-5 w-5"
					/>
				</div>

				<div class="flex items-center gap-6 px-8 py-6">
					<div class="flex-1">
						<label for="live_notifications" class="text-sm font-semibold">Live notifications</label>
						<p class="mt-1 text-xs text-fg2">
							Browser notification when a followed channel goes live. Only while the home page is open.
							{#if typeof Notification !== 'undefined' && Notification.permission === 'denied'}
								Notifications are blocked in your browser settings.
							{/if}
						</p>
					</div>
					<input
						id="live_notifications"
						type="checkbox"
						bind:checked={liveNotifications}
						onchange={() => {
							saved = false;
							if (liveNotifications) requestNotificationPermission();
						}}
						class="h-5 w-5"
					/>
				</div>

				<div class="flex items-center gap-6 px-8 py-6">
					<div class="flex-1">
						<label for="third_party_emotes" class="text-sm font-semibold">7TV · BTTV · FFZ emotes</label>
						<p class="mt-1 text-xs text-fg2">
							Show third-party emotes in chat. They load straight from those services, which can see your
							IP and the channel you watch.
						</p>
					</div>
					<input
						id="third_party_emotes"
						type="checkbox"
						bind:checked={thirdPartyEmotes}
						onchange={() => (saved = false)}
						class="h-5 w-5"
					/>
				</div>

				<div class="flex items-start gap-6 px-8 py-6">
					<div class="flex-1">
						<p class="text-sm font-semibold">Channel labels</p>
						<p class="mt-1 text-xs text-fg2">
							Optional tags for followed channels. Assign or create them from a channel's page. Changes save
							immediately.
						</p>
					</div>
					<details class="group min-w-72">
						<summary
							class="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-fg2 hover:text-fg"
						>
							<span class="inline-block transition-transform group-open:rotate-90">&rsaquo;</span>
							{labels.length} label{labels.length === 1 ? '' : 's'}
							<span class="flex gap-1">
								{#each labels as l (l.id)}
									<span class="h-2.5 w-2.5 rounded-full" style:background={l.color}></span>
								{/each}
							</span>
						</summary>
						<div class="mt-3 flex flex-col gap-2">
							{#each labels as label (label.id)}
								<div class="flex items-center gap-2">
									<input
										type="color"
										list="suggested-colors"
										bind:value={label.color}
										onchange={() => updateLabel(label)}
										aria-label="Label color"
										class="h-9 w-9 shrink-0 cursor-pointer rounded border border-line2 bg-field"
									/>
									<input
										bind:value={label.name}
										onchange={() => updateLabel(label)}
										maxlength="32"
										aria-label="Label name"
										class="min-w-0 flex-1 rounded border border-line2 bg-field px-3 py-2 text-sm outline-none focus:border-line"
									/>
									<button
										type="button"
										onclick={() => deleteLabel(label)}
										class="px-2 text-sm text-fg3 hover:text-danger">Delete</button
									>
								</div>
							{/each}
							<button
								type="button"
								onclick={addLabel}
								class="self-start rounded border-2 border-line px-3 py-1.5 text-sm font-medium text-fg2 hover:bg-field"
								>Add label</button
							>
						</div>
						<!-- suggestions show inside the native color picker (Chromium; others ignore it) -->
						<datalist id="suggested-colors">
							{#each suggestedColors as c (c)}
								<option value={c}></option>
							{/each}
						</datalist>
					</details>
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
