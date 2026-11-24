<script lang="ts">
	import { tick } from 'svelte';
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
	let saving = $state(false);
	let saved = $state(false);
	let error = $state('');
	let permission = $state(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

	let initials = $derived((auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase());
	let name = $derived(auth.user?.email?.split('@')[0] ?? '');
	let userId = $derived(auth.user?.id);

	// same rule as the pre-paint script in app.html and the layout effect
	function applyTheme(t: string | undefined) {
		if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
		else delete document.documentElement.dataset.theme;
	}

	// set via effect (not <svelte:head>) so leaving the page restores the default title
	$effect(() => {
		document.title = 'Settings · streamwatch';
		return () => {
			document.title = 'streamwatch';
			// drop an unsaved theme preview; the layout only re-applies when the saved record changes
			applyTheme(auth.user?.theme);
		};
	});

	type Label = { id: string; name: string; color: string };
	let labels = $state<Label[]>([]);
	let labelsState = $state<'loading' | 'ready' | 'failed'>('loading');
	let labelError = $state('');
	let labelBusy = $state(false);
	let confirmingDelete = $state<string | null>(null);
	let addButton = $state<HTMLButtonElement>();

	async function loadLabels() {
		labelsState = 'loading';
		try {
			labels = await pb.collection('labels').getFullList<Label>({ sort: 'name' });
			labelsState = 'ready';
		} catch {
			labelsState = 'failed';
		}
	}

	// keyed on the id: saving settings replaces auth.user, which shouldn't reload the list
	$effect(() => {
		if (userId) loadLabels();
	});

	async function addLabel() {
		if (!auth.user || labelBusy) return;
		labelBusy = true;
		labelError = '';
		try {
			const label = await pb
				.collection('labels')
				.create<Label>({ user: auth.user.id, name: 'New label', color: nextColor(labels) });
			labels.push(label);
			await tick();
			(document.getElementById(`label-name-${label.id}`) as HTMLInputElement | null)?.select();
		} catch {
			labelError = "Couldn't add a label. Try again.";
		} finally {
			labelBusy = false;
		}
	}

	/** Saves one field from its input. State changes only once PocketBase accepts; otherwise the input shows the stored value again. */
	async function saveLabel(label: Label, field: 'name' | 'color', input: HTMLInputElement) {
		const value = field === 'name' ? input.value.trim() : input.value;
		labelError = '';
		input.value = value;
		if (value === label[field]) return;
		if (!value) {
			input.value = label[field];
			labelError = 'A label needs a name.';
			return;
		}
		try {
			await pb.collection('labels').update(label.id, { [field]: value });
			label[field] = value;
		} catch {
			input.value = label[field];
			labelError = `Couldn't save “${label.name}”. Try again.`;
		}
	}

	async function askDelete(label: Label) {
		labelError = '';
		confirmingDelete = label.id;
		await tick();
		document.getElementById(`cancel-delete-${label.id}`)?.focus();
	}

	async function cancelDelete(label: Label) {
		confirmingDelete = null;
		await tick();
		document.getElementById(`delete-${label.id}`)?.focus();
	}

	async function deleteLabel(label: Label) {
		if (labelBusy) return;
		labelBusy = true;
		labelError = '';
		try {
			await pb.collection('labels').delete(label.id);
			labels = labels.filter((l) => l.id !== label.id);
			confirmingDelete = null;
			// the deleted row held focus; Add is the next stable control (re-enable it first, disabled can't take focus)
			labelBusy = false;
			await tick();
			addButton?.focus();
		} catch {
			labelError = `Couldn't delete “${label.name}”. Try again.`;
		} finally {
			labelBusy = false;
		}
	}

	let toastTimeout: ReturnType<typeof setTimeout> | undefined;

	async function save() {
		if (!auth.user || saving) return;
		saving = true;
		clearTimeout(toastTimeout);
		saved = false;
		error = '';
		try {
			await pb.collection('users').update(auth.user.id, {
				default_quality: defaultQuality,
				theme,
				chat_collapsed: chatCollapsed,
				live_notifications: liveNotifications,
				third_party_emotes: thirdPartyEmotes
			});
			saved = true;
			toastTimeout = setTimeout(() => (saved = false), 3000);
		} catch {
			// stays until the next save: the change wasn't kept
			error = 'Could not save settings. Try again.';
		} finally {
			saving = false;
		}
	}

	const field =
		'w-full rounded border border-line2 bg-field px-3 py-2 text-base outline-none focus:border-line sm:text-sm';
	const row = 'flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8';
	const toggleRow = 'flex items-start justify-between gap-4 py-5 sm:items-center sm:gap-8';
</script>

{#snippet text(id: string, title: string, description: string)}
	<div class="min-w-0 sm:max-w-md">
		<label for={id} class="text-sm font-medium">{title}</label>
		<p id="{id}-desc" class="mt-1 text-sm text-fg2">{description}</p>
	</div>
{/snippet}

{#snippet checkbox(id: string, checked: boolean, onchange: (on: boolean) => void)}
	<!-- a second, wrapping label only widens the hit area to 44px when narrow; the name comes from the row title -->
	<label class="-m-3 flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center sm:m-0 sm:min-h-0 sm:min-w-0">
		<input
			{id}
			type="checkbox"
			{checked}
			onchange={(e) => onchange(e.currentTarget.checked)}
			aria-describedby="{id}-desc"
			class="h-5 w-5 cursor-pointer accent-accent"
		/>
	</label>
{/snippet}

<div class="min-h-screen bg-page text-fg">
	<Header />

	{#if auth.isValid}
		<main class="px-4 py-6 sm:px-8 sm:py-8">
			<div class="max-w-3xl">
				<h1 class="text-2xl font-bold">Settings</h1>
				<p class="mt-1 text-sm text-fg2">Scoped to your account.</p>

				<div class="mt-6 flex min-w-0 items-center gap-3 border-b border-line2 pb-6">
					<span
						aria-hidden="true"
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fg text-sm font-bold text-page"
						>{initials}</span
					>
					<div class="min-w-0">
						<p class="truncate font-bold">{name}</p>
						{#if auth.user?.email}
							<p class="truncate text-sm text-fg2">{auth.user.email}</p>
						{/if}
					</div>
				</div>

				<form onsubmit={(e) => (e.preventDefault(), save())} class="divide-y divide-line2">
					<div class={row}>
						{@render text(
							'default_quality',
							'Default quality',
							"Used for every channel; falls back to best when a channel doesn't offer it."
						)}
						<select
							id="default_quality"
							bind:value={defaultQuality}
							onchange={() => (saved = false)}
							aria-describedby="default_quality-desc"
							class="{field} min-h-11 sm:w-48 sm:min-h-0"
						>
							{#each qualities as q (q)}
								<option value={q}>{q}</option>
							{/each}
						</select>
					</div>

					<div class={row}>
						{@render text(
							'theme',
							'Theme',
							'Catppuccin Latte (light) or Mocha (dark); auto follows your system.'
						)}
						<select
							id="theme"
							bind:value={theme}
							onchange={() => {
								saved = false;
								// live preview; persisted on save, dropped on leaving unsaved
								applyTheme(theme);
							}}
							aria-describedby="theme-desc"
							class="{field} min-h-11 sm:w-48 sm:min-h-0"
						>
							<option value="auto">Auto</option>
							<option value="light">Light (Latte)</option>
							<option value="dark">Dark (Mocha)</option>
						</select>
					</div>

					<div class={toggleRow}>
						{@render text(
							'chat_collapsed',
							'Collapse chat by default',
							'Start channel pages with chat hidden; toggle it any time from the channel view.'
						)}
						{@render checkbox('chat_collapsed', chatCollapsed, (on) => {
							chatCollapsed = on;
							saved = false;
						})}
					</div>

					<div class={toggleRow}>
						<div class="min-w-0 sm:max-w-md">
							<label for="live_notifications" class="text-sm font-medium">Live notifications</label>
							<p id="live_notifications-desc" class="mt-1 text-sm text-fg2">
								Browser notification when a followed channel goes live. Only while the home page is open.
								{#if permission === 'denied'}
									Notifications are blocked in your browser settings.
								{:else if permission === 'unsupported'}
									This browser doesn't support notifications.
								{/if}
							</p>
						</div>
						{@render checkbox('live_notifications', liveNotifications, (on) => {
							liveNotifications = on;
							saved = false;
							if (on) requestNotificationPermission()?.then((p) => (permission = p));
						})}
					</div>

					<div class={toggleRow}>
						{@render text(
							'third_party_emotes',
							'7TV · BTTV · FFZ emotes',
							'Show third-party emotes in chat. They load straight from those services, which can see your IP and the channel you watch.'
						)}
						{@render checkbox('third_party_emotes', thirdPartyEmotes, (on) => {
							thirdPartyEmotes = on;
							saved = false;
						})}
					</div>

					<div class="flex py-5 sm:justify-end">
						<button
							type="submit"
							disabled={saving}
							class="min-h-11 rounded bg-accent px-4 text-sm font-bold text-page hover:opacity-90 disabled:opacity-60 sm:min-h-0 sm:py-2.5"
						>
							{saving ? 'Saving…' : 'Save changes'}
						</button>
					</div>
				</form>

				<!-- outside the form: label edits save on their own, and Enter in a name must not submit the settings -->
				<section aria-labelledby="labels-heading" class="border-t border-line2 pt-6">
					<h2 id="labels-heading" class="text-base font-bold">Channel labels</h2>
					<p class="mt-1 text-sm text-fg2 sm:max-w-md">
						Optional tags for followed channels. Assign or create them from a channel's page. Changes save
						immediately.
					</p>

					{#if labelsState === 'loading'}
						<p class="mt-4 text-sm text-fg2">Loading labels…</p>
					{:else if labelsState === 'failed'}
						<button
							type="button"
							onclick={loadLabels}
							class="mt-4 flex min-h-11 items-center gap-1.5 rounded bg-field px-2 py-0.5 text-sm text-fg2 hover:bg-skel2 sm:min-h-0"
						>
							<span class="h-1.5 w-1.5 rounded-full bg-danger"></span>
							Couldn't load your labels — try again
						</button>
					{:else}
						<details class="group mt-4 max-w-md">
							<summary
								class="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-sm font-medium text-fg2 hover:text-fg sm:min-h-0 [&::-webkit-details-marker]:hidden"
							>
								<svg
									aria-hidden="true"
									viewBox="0 0 16 16"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									class="h-3 w-3 group-open:rotate-90 motion-safe:transition-transform"
									><path d="M6 3.5 10.5 8 6 12.5" /></svg
								>
								{labels.length} label{labels.length === 1 ? '' : 's'}
								<span class="flex gap-1" aria-hidden="true">
									{#each labels as l (l.id)}
										<span class="h-2.5 w-2.5 rounded-full" style:background={l.color}></span>
									{/each}
								</span>
							</summary>
							<div class="mt-3 flex flex-col gap-2">
								{#if !labels.length}
									<p class="text-sm text-fg2">No labels yet.</p>
								{/if}
								{#each labels as label (label.id)}
									<div class="flex flex-wrap items-center gap-2">
										{#if confirmingDelete === label.id}
											<p class="min-w-0 flex-1 text-sm">Delete “{label.name}” from all your channels?</p>
											<div class="flex gap-2">
												<button
													type="button"
													onclick={() => deleteLabel(label)}
													disabled={labelBusy}
													class="min-h-11 rounded border border-line2 px-3 text-sm font-medium text-fg2 hover:bg-field disabled:opacity-60 sm:min-h-0 sm:py-1.5"
													>Delete</button
												>
												<button
													type="button"
													id="cancel-delete-{label.id}"
													onclick={() => cancelDelete(label)}
													class="min-h-11 rounded px-3 text-sm font-medium text-fg2 hover:bg-field sm:min-h-0 sm:py-1.5"
													>Cancel</button
												>
											</div>
										{:else}
											<input
												type="color"
												list="suggested-colors"
												value={label.color}
												onchange={(e) => saveLabel(label, 'color', e.currentTarget)}
												aria-label="Color for {label.name}"
												class="h-11 w-11 shrink-0 cursor-pointer rounded border border-line2 bg-field sm:h-9 sm:w-9"
											/>
											<input
												id="label-name-{label.id}"
												value={label.name}
												onchange={(e) => saveLabel(label, 'name', e.currentTarget)}
												maxlength="32"
												aria-label="Rename {label.name}"
												class="{field} min-h-11 min-w-0 flex-1 sm:min-h-0"
											/>
											<button
												type="button"
												id="delete-{label.id}"
												onclick={() => askDelete(label)}
												aria-label="Delete {label.name}"
												class="min-h-11 rounded px-2 text-sm text-fg2 hover:bg-field hover:text-fg sm:min-h-0 sm:py-1.5"
												>Delete</button
											>
										{/if}
									</div>
								{/each}
								<button
									type="button"
									bind:this={addButton}
									onclick={addLabel}
									disabled={labelBusy}
									class="min-h-11 self-start rounded border border-line2 px-3 text-sm font-medium text-fg2 hover:bg-field disabled:opacity-60 sm:min-h-0 sm:py-1.5"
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
					{/if}

					<div role="alert" class="mt-3">
						{#if labelError}
							<p class="flex items-center gap-1.5 text-sm">
								<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-danger"></span>{labelError}
							</p>
						{/if}
					</div>
				</section>
			</div>
		</main>
	{:else}
		<main class="px-4 py-10 sm:px-8">
			<p class="text-sm text-fg2">
				<a href="/login" class="text-fg underline underline-offset-2 hover:text-accent">Log in</a> to change
				your settings.
			</p>
		</main>
	{/if}

	<!-- live regions stay mounted so the toast text is announced when it appears -->
	<div class="pointer-events-none fixed inset-x-4 bottom-4 flex justify-end sm:inset-x-auto sm:bottom-6 sm:right-6">
		<div role="status">
			{#if saved}
				<p
					class="flex items-center gap-2 rounded border border-line2 bg-panel px-4 py-3 text-sm font-medium shadow-lg"
				>
					<span class="h-2 w-2 rounded-full bg-accent"></span>
					Settings saved
				</p>
			{/if}
		</div>
		<div role="alert">
			{#if error}
				<p
					class="flex items-center gap-2 rounded border border-line2 bg-panel px-4 py-3 text-sm font-medium shadow-lg"
				>
					<span class="h-2 w-2 shrink-0 rounded-full bg-danger"></span>
					{error}
				</p>
			{/if}
		</div>
	</div>
</div>
