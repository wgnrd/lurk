<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { addWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import { formatViewers, formatUptime, formatAgo, nextColor, requestNotificationPermission } from '$lib/format';
	import Header from '$lib/Header.svelte';
	import Chat from '$lib/Chat.svelte';
	import Player from '$lib/Player.svelte';

	interface Meta {
		is_live: boolean;
		title: string | null;
		game: string | null;
		viewers: number | null;
		avatar_url: string | null;
		started_at: string | null;
		channel_not_found: boolean;
		display_name: string | null;
		description: string | null;
		offline_image_url: string | null;
		followers: number | null;
		last_broadcast: { title: string | null; game: string | null; started_at: string } | null;
	}

	let channel = $derived((page.params.channel ?? '').toLowerCase());

	let meta = $state<Meta | null>(null);
	let offline = $derived(!!meta && !meta.is_live);

	// set via effect (not <svelte:head>) so leaving the page restores the default title
	$effect(() => {
		const name = meta?.display_name ?? channel;
		document.title = meta?.title ? `${name} – ${meta.title}` : `${name} · streamwatch`;
		return () => (document.title = 'streamwatch');
	});
	let quality = $state('best');
	// "theater" = chat collapsed; starts from the user's saved default
	let theater = $state(!!auth.user?.chat_collapsed);
	let followId = $state<string | null>(null);
	let followBusy = $state(false);
	let followError = $state('');
	let followLabels = $state<string[]>([]);
	type Label = { id: string; name: string; color: string };
	let allLabels = $state<Label[]>([]);
	let labelsUp = $state(false);
	let labelQuery = $state('');
	let matchingLabels = $derived(
		allLabels.filter((l) => l.name.toLowerCase().includes(labelQuery.trim().toLowerCase()))
	);
	let canCreateLabel = $derived(
		labelQuery.trim() !== '' &&
			!allLabels.some((l) => l.name.toLowerCase() === labelQuery.trim().toLowerCase())
	);

	// open the labels menu upward when it would run off the bottom of the viewport
	function placeLabels(e: Event) {
		const details = e.currentTarget as HTMLDetailsElement;
		if (!details.open) return;
		labelsUp = false;
		const menu = details.lastElementChild as HTMLElement;
		requestAnimationFrame(() => {
			labelsUp = menu.getBoundingClientRect().bottom > window.innerHeight;
		});
	}
	let now = $state(Date.now());

	async function refreshMeta() {
		const c = channel;
		try {
			const res = await fetch(`/meta/${c}`);
			// a slow answer for the previous channel must not land on this one
			if (res.ok && c === channel) meta = await res.json();
		} catch {
			// keep the last known meta; the next poll tries again
		}
	}

	async function loadFollowState() {
		const c = channel;
		if (!auth.isValid || !auth.user) {
			followId = null;
			return;
		}
		try {
			const record = await pb
				.collection('follows')
				.getFirstListItem(`user="${auth.user.id}" && channel="${c}"`);
			if (c !== channel) return;
			followId = record.id;
			followLabels = record.labels ?? [];
		} catch {
			if (c === channel) followId = null;
		}
		try {
			allLabels = await pb.collection('labels').getFullList<Label>({ sort: 'name' });
		} catch {
			// the menu just shows no labels; creating one still works
		}
	}

	async function toggleLabel(id: string) {
		if (!followId) return;
		const before = followLabels;
		followError = '';
		followLabels = followLabels.includes(id)
			? followLabels.filter((l) => l !== id)
			: [...followLabels, id];
		try {
			await pb.collection('follows').update(followId, { labels: followLabels });
		} catch {
			followLabels = before;
			followError = "Couldn't save labels. Try again.";
		}
	}

	async function createLabel() {
		if (!auth.user || !canCreateLabel) return;
		const name = labelQuery.trim();
		followError = '';
		let label: Label;
		try {
			label = await pb
				.collection('labels')
				.create<Label>({ user: auth.user.id, name, color: nextColor(allLabels) });
		} catch {
			followError = `Couldn't create “${name}”. Try again.`;
			return;
		}
		allLabels = [...allLabels, label].sort((a, b) => a.name.localeCompare(b.name));
		labelQuery = '';
		await toggleLabel(label.id);
	}

	function onLabelQueryKey(e: KeyboardEvent) {
		if (e.key !== 'Enter') return;
		e.preventDefault();
		if (canCreateLabel) createLabel();
		else if (matchingLabels.length === 1) toggleLabel(matchingLabels[0].id);
	}

	async function toggleFollow() {
		// busy guard: a double click used to create two follow records
		if (!auth.isValid || !auth.user || followBusy) return;
		followBusy = true;
		followError = '';
		const unfollowing = !!followId;
		try {
			if (followId) {
				await pb.collection('follows').delete(followId);
				followId = null;
				followLabels = [];
			} else {
				const record = await pb.collection('follows').create({ user: auth.user.id, channel });
				followId = record.id;
				if (auth.user.live_notifications) requestNotificationPermission();
			}
		} catch {
			followError = `Couldn't ${unfollowing ? 'unfollow' : 'follow'} ${channel}. Try again.`;
		} finally {
			followBusy = false;
		}
	}

	// per channel, not onMount: SvelteKit reuses this component from /a to /b, so onMount ran only for the first channel
	$effect(() => {
		const c = channel;
		untrack(() => {
			meta = null;
			followId = null;
			followLabels = [];
			followError = '';
			labelQuery = '';
			quality = 'best';
			addWatched(c);
			refreshMeta();
			loadFollowState();
		});
		const poll = setInterval(refreshMeta, 60_000);
		return () => clearInterval(poll);
	});

	$effect(() => {
		const tick = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(tick);
	});
</script>

{#key channel}
	<div class="flex h-dvh flex-col bg-page text-fg">
		<Header />
		<main class="flex min-h-0 flex-1 flex-col wide:flex-row">
			<!-- stacked: video keeps 16:9 at full width, chat takes the rest (or video grows when chat is hidden) -->
			<div class="flex min-w-0 flex-col wide:min-h-0 wide:flex-1 {theater ? 'min-h-0 flex-1' : ''}">
				<div class="relative aspect-video border border-line2 bg-black wide:aspect-auto wide:flex-1 {theater ? 'flex-1' : ''}">
					{#if offline && meta}
						<div class="absolute inset-0 overflow-y-auto">
							{#if meta.offline_image_url}
								<img src={meta.offline_image_url} alt="" class="absolute inset-0 h-full w-full object-cover opacity-30" />
							{/if}
							<div class="relative flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
								{#if meta.avatar_url}
									<img src={meta.avatar_url} alt="" class="h-20 w-20 rounded-full border border-white/20" />
								{/if}
								<div>
									<p class="text-2xl font-bold">{meta.display_name ?? channel}</p>
									<p class="text-sm text-neutral-300">
										{meta.channel_not_found ? 'Channel not found' : 'Offline'}{#if meta.followers != null}
											{' '}&middot; {formatViewers(meta.followers)} followers{/if}
									</p>
								</div>
								{#if meta.description}
									<p class="max-w-lg text-sm text-neutral-200">{meta.description}</p>
								{/if}
								{#if meta.last_broadcast}
									<div class="max-w-lg rounded bg-black/60 px-4 py-3 text-sm">
										<p class="text-xs text-neutral-400">
											Last stream &middot; {formatAgo(meta.last_broadcast.started_at, now)}
										</p>
										{#if meta.last_broadcast.title}
											<p class="font-semibold">{meta.last_broadcast.title}</p>
										{/if}
										{#if meta.last_broadcast.game}
											<p class="text-neutral-300">{meta.last_broadcast.game}</p>
										{/if}
									</div>
								{/if}
								{#if theater}
									<button
										onclick={() => (theater = false)}
										class="min-h-11 rounded border border-neutral-700 bg-neutral-900/80 px-3 py-2.5 text-xs wide:min-h-0 wide:py-1"
										>Show chat</button
									>
								{/if}
							</div>
						</div>
					{:else}
						<Player {channel} bind:quality bind:theater />
					{/if}
					{#if meta?.is_live}
						<div class="pointer-events-none absolute left-3 top-3 flex gap-2">
							<span class="rounded bg-accent px-2 py-1 text-xs font-bold uppercase text-page"
								>Live</span
							>
							{#if meta.started_at}
								<span class="rounded bg-black/70 px-2 py-1 font-mono text-xs text-white"
									>{formatUptime(meta.started_at, now)}</span
								>
							{/if}
							<!-- stacked: the player's own quality select already shows it, and the chips would run under the 44px controls -->
							<span class="hidden rounded bg-black/70 px-2 py-1 text-xs text-white wide:inline">{quality}</span>
						</div>
					{/if}
				</div>
				<div
					class="flex flex-wrap items-center justify-between gap-3 bg-panel px-4 py-3"
				>
					<div class="flex min-w-0 items-center gap-3">
						{#if meta?.avatar_url}
							<img src={meta.avatar_url} alt="" class="h-10 w-10 shrink-0 rounded-full" />
						{/if}
						<div class="min-w-0">
							<h1 class="truncate font-bold">{meta?.title ?? meta?.display_name ?? channel}</h1>
							<p class="truncate text-sm text-fg2">
								{channel}{#if meta?.game}{' '}&middot; {meta.game}{/if}
								{#if meta?.viewers != null}
									&middot; <span class="font-semibold text-accent"
										>{formatViewers(meta.viewers)} viewers</span
									>{/if}
								{#if meta?.channel_not_found}{' '}&middot; Channel not found{/if}
							</p>
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<a
							href="/multiview?channels={channel}"
							class="flex min-h-11 items-center rounded border border-line2 px-3 py-2.5 text-sm font-medium text-fg2 hover:bg-field wide:min-h-0"
							>Multi-view</a
						>
						{#if followId}
							<details class="relative" ontoggle={placeLabels}>
								<summary
									class="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded border border-line2 px-3 py-2.5 text-sm font-medium text-fg2 hover:bg-field wide:min-h-0 [&::-webkit-details-marker]:hidden"
								>
									{#each allLabels.filter((l) => followLabels.includes(l.id)) as l (l.id)}
										<span class="h-2.5 w-2.5 rounded-full" style:background={l.color}></span>
									{/each}
									Labels
								</summary>
								<div
									class="absolute right-0 z-10 {labelsUp ? 'bottom-full mb-2' : 'mt-2'} flex w-48 flex-col rounded border border-line2 bg-panel px-3 py-2 text-sm shadow-lg"
								>
									<input
										bind:value={labelQuery}
										onkeydown={onLabelQueryKey}
										placeholder="Search or create…"
										aria-label="Search labels"
										class="mb-1 rounded border border-line2 bg-field px-2 py-1 text-sm outline-none focus:border-line"
									/>
									{#each matchingLabels as l (l.id)}
										<label class="flex cursor-pointer items-center gap-2 py-1">
											<input
												type="checkbox"
												checked={followLabels.includes(l.id)}
												onchange={() => toggleLabel(l.id)}
											/>
											<span class="h-2.5 w-2.5 shrink-0 rounded-full" style:background={l.color}
											></span>
											<span class="truncate">{l.name}</span>
										</label>
									{/each}
									{#if canCreateLabel}
										<button
											type="button"
											onclick={createLabel}
											class="truncate py-1 text-left text-fg2 hover:text-accent"
											>+ Create “{labelQuery.trim()}”</button
										>
									{:else if !matchingLabels.length}
										<p class="py-1 text-fg3">Type to create a label</p>
									{/if}
								</div>
							</details>
						{/if}
						{#if auth.isValid}
							<!-- data-state + :disabled marks an in-flight follow; the pop and ring only play when leaving it, never on page load -->
							<button
								onclick={toggleFollow}
								disabled={followBusy}
								data-state={followId ? 'Following' : 'Follow'}
								class="fb min-h-11 rounded border px-3 py-2.5 text-sm font-bold disabled:opacity-60 wide:min-h-0 {followId
									? 'border-line2 text-fg2 hover:bg-field'
									: 'border-transparent bg-accent text-page hover:opacity-90'}"
							>
								<span class="tally" aria-hidden="true"><span class="tally-fill"></span></span>
								<!-- the hidden "Following" reserves the width so the button never jumps -->
								<span class="fb-label"><span class="fb-sizer" aria-hidden="true">Following</span><span>{followId ? 'Following' : 'Follow'}</span></span>
								<span class="ring" aria-hidden="true"></span>
							</button>
						{/if}
					</div>
					<!-- mounted always so the message is announced; sr-only keeps the empty line out of the layout -->
					<p role="alert" class="flex w-full items-center gap-2 text-sm {followError ? '' : 'sr-only left-0'}">
						{#if followError}<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-danger"></span>{followError}{/if}
					</p>
				</div>
			</div>
			<div class="min-h-0 w-full flex-1 border-t {theater ? 'hidden' : ''} border-line2 wide:w-96 wide:flex-none wide:border-l wide:border-t-0">
				<Chat {channel} onhide={() => (theater = true)} />
			</div>
		</main>
	</div>
{/key}

<style>
	.fb { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
	.fb[data-state='Follow']:disabled { opacity: 1; cursor: progress; }
	.fb-label { display: inline-grid; justify-items: center; }
	.fb-label > * { grid-area: 1 / 1; }
	.fb-sizer { visibility: hidden; }

	/* Tally light: hollow while you can follow, lit once you do */
	.tally { position: relative; width: 8px; height: 8px; flex: none; box-sizing: border-box; border: 1.5px solid currentColor; border-radius: 9999px; }
	.tally-fill { position: absolute; inset: -1.5px; display: none; border-radius: 9999px; background: var(--accent); }
	.fb[data-state='Following'] .tally { border-color: transparent; }
	.fb[data-state='Following'] .tally-fill { display: block; transform: scale(1); transition: transform 520ms cubic-bezier(0.34, 1.9, 0.5, 1); }
	.fb[data-state='Follow']:disabled .tally-fill { display: block; transform: scale(0.3); background: var(--page); }

	/* One broadcast ring off the whole button, then gone */
	.ring { position: absolute; inset: -1px; display: none; border: 1px solid var(--accent); border-radius: 4px; pointer-events: none; }
	.fb[data-state='Follow']:disabled .ring { display: block; opacity: 0.9; transform: scale(1); }
	.fb[data-state='Following'] .ring { display: block; opacity: 0; transform: scale(1.35, 1.77);
		transition: transform 700ms cubic-bezier(0.16, 1, 0.3, 1), opacity 700ms cubic-bezier(0.16, 1, 0.3, 1); }

	@media (prefers-reduced-motion: reduce) {
		.fb, .fb * { transition-duration: 0s !important; }
	}
</style>
