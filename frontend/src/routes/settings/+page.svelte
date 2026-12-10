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
	let addButton = $state<HTMLElement>();
	let newName = $state('');
	// Catppuccin names for suggestedColors, same order
	const colorNames = ['Red', 'Peach', 'Yellow', 'Green', 'Teal', 'Sky', 'Blue', 'Lavender', 'Mauve', 'Pink'];

	async function createLabel(e: SubmitEvent) {
		e.preventDefault();
		const name = newName.trim();
		if (!auth.user || labelBusy || !name) return;
		labelBusy = true;
		labelError = '';
		try {
			const label = await pb
				.collection('labels')
				.create<Label>({ user: auth.user.id, name, color: nextColor(labels) });
			labels.push(label);
			labels.sort((a, b) => a.name.localeCompare(b.name));
			newName = '';
		} catch {
			labelError = `Couldn't add “${name}”. Try again.`;
		} finally {
			labelBusy = false;
		}
	}

	async function setColor(label: Label, color: string) {
		if (color === label.color) return;
		const prev = label.color;
		label.color = color;
		labelError = '';
		try {
			await pb.collection('labels').update(label.id, { color });
		} catch {
			label.color = prev;
			labelError = `Couldn't save “${label.name}”. Try again.`;
		}
	}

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

	// Admin section: sign-up switch and user roles, saved immediately like labels
	type Member = { id: string; email: string; role: string; created: string };
	let isAdmin = $derived(auth.user?.role === 'admin');
	let members = $state<Member[]>([]);
	let instance = $state<{ id: string; signup_open: boolean } | null>(null);
	let adminState = $state<'loading' | 'ready' | 'failed'>('loading');
	let adminError = $state('');
	let adminCount = $derived(members.filter((m) => m.role === 'admin').length);

	async function loadAdmin() {
		adminState = 'loading';
		try {
			const [list, settings] = await Promise.all([
				pb.collection('users').getFullList<Member>({
					sort: 'created',
					fields: 'id,email,role,created',
					requestKey: null
				}),
				pb.collection('instance_settings').getList(1, 1, { requestKey: null })
			]);
			members = list;
			instance = settings.items[0] ? { id: settings.items[0].id, signup_open: settings.items[0].signup_open } : null;
			adminState = 'ready';
		} catch {
			adminState = 'failed';
		}
	}

	$effect(() => {
		if (userId && isAdmin) loadAdmin();
	});

	async function setSignupOpen(on: boolean) {
		if (!instance) return;
		adminError = '';
		instance.signup_open = on;
		try {
			await pb.collection('instance_settings').update(instance.id, { signup_open: on });
		} catch {
			instance.signup_open = !on;
			adminError = "Couldn't change sign-up. Try again.";
		}
	}

	async function setRole(member: Member, role: string) {
		const prev = member.role;
		adminError = '';
		member.role = role;
		try {
			// on your own record the SDK also updates auth.user, so demoting yourself hides this section
			await pb.collection('users').update(member.id, { role }, { requestKey: null });
		} catch {
			member.role = prev;
			adminError = `Couldn't change the role of ${member.email}. Try again.`;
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

				<form id="settings-form" onsubmit={(e) => (e.preventDefault(), save())} class="divide-y divide-line2">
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

				</form>

				<!-- outside the form: label edits save on their own, and Enter in a name must not submit the settings -->
				<section aria-labelledby="labels-heading" class="border-t border-line2 py-5">
					<details class="group">
						<summary
							class="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden"
						>
							<div class="min-w-0 sm:max-w-md">
								<h2 id="labels-heading" class="text-sm font-medium">Channel labels</h2>
								<p class="mt-1 text-sm text-fg2">
									Optional tags for followed channels. Assign or create them from a channel's page. Changes
									save immediately.
								</p>
							</div>
							<span class="flex min-h-11 shrink-0 items-center gap-2 text-sm text-fg2 group-hover:text-fg sm:min-h-0">
								{#if labelsState === 'ready'}
									<span class="flex gap-1" aria-hidden="true">
										{#each labels.slice(0, 5) as l (l.id)}
											<span class="h-2 w-2 rounded-full" style:background={l.color}></span>
										{/each}
									</span>
									{labels.length} label{labels.length === 1 ? '' : 's'}
								{/if}
								<svg
									aria-hidden="true"
									viewBox="0 0 16 16"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									class="h-3.5 w-3.5 group-open:rotate-90 motion-safe:transition-transform"
									><path d="M6 3.5 10.5 8 6 12.5" /></svg
								>
							</span>
						</summary>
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
							<div class="mt-4 flex max-w-md flex-col gap-2">
								<form onsubmit={createLabel} class="flex items-center gap-2 rounded border border-line2 bg-field pr-1">
									<span class="ml-3 h-2.5 w-2.5 shrink-0 rounded-full" style:background={nextColor(labels)} aria-hidden="true"></span>
									<input bind:this={addButton} bind:value={newName} maxlength="32" placeholder="New label" aria-label="New label name"
										class="min-h-11 min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-fg3 sm:min-h-0 sm:text-sm" />
									<button type="submit" disabled={labelBusy || !newName.trim()}
										class="min-h-11 shrink-0 rounded px-3 text-sm font-medium text-fg2 hover:bg-field hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent sm:min-h-0 sm:py-1.5">Add</button>
								</form>
								<ul class="flex flex-col gap-1">
									{#each labels as label (label.id)}
										<li>
											{#if confirmingDelete === label.id}
												<div class="flex flex-wrap items-center gap-2 py-2">
													<p class="min-w-0 flex-1 text-sm">Delete “{label.name}” from all your channels?</p>
													<div class="flex gap-2">
														<button type="button" onclick={() => deleteLabel(label)} disabled={labelBusy}
															class="min-h-11 rounded border border-line2 px-3 text-sm font-medium text-fg2 hover:bg-field disabled:opacity-60 sm:min-h-0 sm:py-1.5">Delete</button>
														<button type="button" id="cancel-delete-{label.id}" onclick={() => cancelDelete(label)}
															class="min-h-11 rounded px-3 text-sm font-medium text-fg2 hover:bg-field sm:min-h-0 sm:py-1.5">Cancel</button>
													</div>
												</div>
											{:else}
												<div class="flex items-center gap-1">
													<details class="pop relative shrink-0">
														<summary class="dotbtn" aria-label="Color for {label.name}" style:--c={label.color}></summary>
														<div class="popover">
															<div role="radiogroup" aria-label="Color for {label.name}" class="flex flex-wrap gap-1">
																{#if !suggestedColors.includes(label.color)}
																	<button type="button" role="radio" aria-checked="true" aria-label="Current color" class="pal" style:--c={label.color}></button>
																{/if}
																{#each suggestedColors as c, i (c)}
																	<button type="button" role="radio" aria-checked={label.color === c} aria-label={colorNames[i]} title={colorNames[i]}
																		onclick={(e) => { setColor(label, c); e.currentTarget.closest('details')?.removeAttribute('open'); }} class="pal" style:--c={c}></button>
																{/each}
															</div>
														</div>
													</details>
													<input id="label-name-{label.id}" value={label.name}
														onchange={(e) => saveLabel(label, 'name', e.currentTarget)}
														onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
														maxlength="32" aria-label="Name of {label.name}" class="quiet min-h-11 min-w-0 flex-1 sm:min-h-0" />
													<button type="button" id="delete-{label.id}" onclick={() => askDelete(label)} aria-label="Delete {label.name}" title="Delete"
														class="flex min-h-11 min-w-11 items-center justify-center rounded text-fg3 hover:bg-field hover:text-fg sm:min-h-8 sm:min-w-8"><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="M2.5 4.5h11M6.5 4.5V3h3v1.5M4 4.5l.7 8.5h6.6l.7-8.5" /></svg></button>
												</div>
											{/if}
										</li>
									{/each}
								</ul>
							</div>
						{/if}
					</details>

					<div role="alert" class="mt-3 empty:mt-0">
						{#if labelError}
							<p class="flex items-center gap-1.5 text-sm">
								<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-danger"></span>{labelError}
							</p>
						{/if}
					</div>
				</section>

				{#if isAdmin}
					<section aria-labelledby="admin-heading" class="border-t border-line2 py-5">
						<h2 id="admin-heading" class="text-sm font-medium">Admin</h2>
						<p class="mt-1 text-sm text-fg2">For the whole instance; only admins see this. Changes save immediately.</p>
						{#if adminState === 'loading'}
							<p class="mt-4 text-sm text-fg2">Loading…</p>
						{:else if adminState === 'failed'}
							<button
								type="button"
								onclick={loadAdmin}
								class="mt-4 flex min-h-11 items-center gap-1.5 rounded bg-field px-2 py-0.5 text-sm text-fg2 hover:bg-skel2 sm:min-h-0"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-danger"></span>
								Couldn't load the admin settings — try again
							</button>
						{:else}
							{#if instance}
								<div class={toggleRow}>
									{@render text(
										'signup_open',
										'Open sign-up',
										'Anyone who can reach this instance can create an account. Existing accounts keep working when it is off.'
									)}
									{@render checkbox('signup_open', instance.signup_open, setSignupOpen)}
								</div>
							{/if}
							<h3 class="mt-2 text-sm font-medium">Users</h3>
							<ul class="mt-2 divide-y divide-line2">
								{#each members as member (member.id)}
									{@const lastAdmin = member.role === 'admin' && adminCount === 1}
									<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
										<div class="min-w-0">
											<p class="truncate text-sm">
												{member.email}{#if member.id === userId}<span class="text-fg2">{' '}(you)</span>{/if}
											</p>
											<p class="text-xs text-fg2">
												Joined {member.created.slice(0, 10)}{#if lastAdmin}{' '}&middot; the only admin{/if}
											</p>
										</div>
										<select
											value={member.role || 'user'}
											onchange={(e) => setRole(member, e.currentTarget.value)}
											disabled={lastAdmin}
											aria-label="Role for {member.email}"
											class="{field} min-h-11 sm:min-h-0 sm:w-32 disabled:opacity-60"
										>
											<option value="user">User</option>
											<option value="admin">Admin</option>
										</select>
									</li>
								{/each}
							</ul>
						{/if}
						<div role="alert" class="mt-3 empty:mt-0">
							{#if adminError}
								<p class="flex items-center gap-1.5 text-sm">
									<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-danger"></span>{adminError}
								</p>
							{/if}
						</div>
					</section>
				{/if}

				<!-- outside the form so it can sit last; form= still submits the settings above -->
				<div class="flex border-t border-line2 py-5 sm:justify-end">
					<button
						type="submit"
						form="settings-form"
						disabled={saving}
						class="min-h-11 rounded bg-accent px-4 text-sm font-bold text-page hover:opacity-90 disabled:opacity-60 sm:min-h-0 sm:py-2.5"
					>
						{saving ? 'Saving…' : 'Save changes'}
					</button>
				</div>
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

<style>
	/* palette swatches: a ring marks the current colour */
	.pal { width: 28px; height: 28px; border-radius: 9999px; background: var(--c); border: 2px solid transparent; outline: none; cursor: pointer; box-shadow: inset 0 0 0 2px var(--page); }
	.pal[aria-checked='true'], .pal[aria-checked='true']:hover { border-color: var(--fg); }
	.pal:hover { border-color: var(--line); }
	.pal:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

	/* colour dot that opens the palette popover */
	.pop > summary { list-style: none; }
	.pop > summary::-webkit-details-marker { display: none; }
	.dotbtn { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 4px; cursor: pointer; }
	.dotbtn::before { content: ''; width: 14px; height: 14px; border-radius: 9999px; background: var(--c); }
	.dotbtn:hover, .pop[open] > .dotbtn { background: var(--field); }
	.dotbtn:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
	.popover { position: absolute; left: 0; top: calc(100% + 4px); z-index: 20; width: max-content; max-width: 196px; padding: 8px; border: 1px solid var(--line2); border-radius: 4px; background: var(--panel);
		box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1); }

	/* label name reads as text; the field appears on hover and focus */
	.quiet { border: 1px solid transparent; border-radius: 4px; background: transparent; padding: 6px 8px; font-size: 16px; color: var(--fg); outline: none; }
	.quiet:hover { border-color: var(--line2); }
	.quiet:focus { border-color: var(--line); background: var(--field); }

	@media (max-width: 639px) {
		.pal { width: 40px; height: 40px; }
	}
	@media (min-width: 640px) {
		.dotbtn { width: 32px; height: 32px; }
		.quiet { font-size: 14px; }
	}
</style>
