<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb, auth, getSignupOpen } from '$lib/pocketbase.svelte';
	import Header from '$lib/Header.svelte';
	import { formatViewers, formatUptime, channelFrom, newlyLive, byLastLive } from '$lib/format';

	type Label = { id: string; name: string; color: string };
	type ChannelStatus = {
		channel: string;
		labels: Label[];
		is_live: boolean;
		thumbnail_url: string | null;
		title: string | null;
		game: string | null;
		viewers: number | null;
		started_at: string | null;
		last_broadcast: { started_at: string } | null;
	};

	const EMPTY_STATUS = {
		is_live: false,
		thumbnail_url: null,
		title: null,
		game: null,
		viewers: null,
		started_at: null,
		last_broadcast: null
	};

	let inputValue = $state('');
	let followed = $state<ChannelStatus[]>([]);
	let offlineSort = $state<'recent' | 'az'>('recent');
	type GroupMode = 'none' | 'label' | 'game';
	type Group = { key: string; name: string; color?: string; channels: ChannelStatus[] };
	const LIVE_GROUP_KEY = 'streamwatch:liveGroup';
	const OFFLINE_GROUP_KEY = 'streamwatch:offlineGroupByLabel';
	const savedLive = localStorage.getItem(LIVE_GROUP_KEY);
	let liveGroup = $state<GroupMode>(
		savedLive === 'label' || savedLive === 'game' ? savedLive : 'none'
	);
	let offlineGroupByLabel = $state(localStorage.getItem(OFFLINE_GROUP_KEY) === '1');
	$effect(() => localStorage.setItem(LIVE_GROUP_KEY, liveGroup));
	$effect(() => localStorage.setItem(OFFLINE_GROUP_KEY, offlineGroupByLabel ? '1' : '0'));
	let now = $state(Date.now());
	// time of the last refresh where every request succeeded; null until then
	let lastRefreshedAt = $state<number | null>(null);
	let loaded = $state(false);
	let refreshFailed = $state(false);
	let refreshing = false;

	let liveFollowed = $derived(followed.filter((c) => c.is_live));
	let offlineFollowed = $derived(followed.filter((c) => !c.is_live));
	let sortedOfflineFollowed = $derived(
		[...offlineFollowed].sort(
			offlineSort === 'az' ? (a, b) => a.channel.localeCompare(b.channel) : byLastLive
		)
	);
	/**
	 * Split channels into groups. By label: a channel appears under each of its labels, groups A–Z.
	 * By game: one group per game, most total viewers first. Channels without a label/game go last.
	 * Mode 'none' returns one unnamed group.
	 */
	function groupsOf(channels: ChannelStatus[], mode: GroupMode): Group[] {
		if (mode === 'none') return [{ key: '', name: '', channels }];
		const groups = new Map<string, Group>();
		const rest: ChannelStatus[] = [];
		for (const c of channels) {
			const keys =
				mode === 'label'
					? c.labels.map((l) => ({ key: l.id, name: l.name, color: l.color }))
					: c.game
						? [{ key: c.game, name: c.game }]
						: [];
			if (!keys.length) rest.push(c);
			for (const k of keys) {
				if (!groups.has(k.key)) groups.set(k.key, { ...k, channels: [] });
				groups.get(k.key)!.channels.push(c);
			}
		}
		const viewers = (g: Group) => g.channels.reduce((sum, c) => sum + (c.viewers ?? 0), 0);
		const sorted = [...groups.values()].sort(
			(a, b) => (mode === 'game' ? viewers(b) - viewers(a) : 0) || a.name.localeCompare(b.name)
		);
		if (rest.length)
			sorted.push({ key: '', name: mode === 'label' ? 'Unlabeled' : 'No category', channels: rest });
		return sorted;
	}
	let refreshedSecondsAgo = $derived(
		lastRefreshedAt === null ? 0 : Math.max(0, Math.floor((now - lastRefreshedAt) / 1000))
	);

	let inputInvalid = $state(false);
	let signupOpen = $state(false);

	function watch() {
		const channel = channelFrom(inputValue);
		inputInvalid = !channel && inputValue.trim() !== '';
		if (channel) goto(`/${channel}`);
	}

	/** Fetches metadata per channel; `failed` is true if any request errored (network or 5xx). */
	async function withMeta(
		follows: { channel: string; labels: Label[] }[]
	): Promise<{ statuses: ChannelStatus[]; failed: boolean }> {
		const before = new Map(followed.map((c) => [c.channel, c]));
		let failed = false;
		const statuses = await Promise.all(
			follows.map(async (f): Promise<ChannelStatus> => {
				try {
					const res = await fetch(`/meta/${f.channel}`);
					if (res.ok) return { ...EMPTY_STATUS, ...(await res.json()), ...f };
					if (res.status < 500) return { ...EMPTY_STATUS, ...f };
				} catch {}
				failed = true;
				// keep the last known status so a blip doesn't flip a live channel offline (and re-notify later)
				return { ...EMPTY_STATUS, ...before.get(f.channel), ...f };
			})
		);
		return { statuses, failed };
	}

	async function refreshFollowed() {
		// the retry button and the poll must not overlap: both would diff against the same list and notify twice
		if (!auth.user || refreshing) return;
		refreshing = true;
		try {
			const follows = await pb
				.collection('follows')
				.getFullList({ filter: `user="${auth.user.id}"`, expand: 'labels' });
			const { statuses: next, failed } = await withMeta(
				follows.map((f) => ({ channel: f.channel, labels: f.expand?.labels ?? [] }))
			);
			if (
				auth.user?.live_notifications &&
				typeof Notification !== 'undefined' &&
				Notification.permission === 'granted'
			) {
				for (const c of newlyLive(followed, next)) {
					const n = new Notification(`${c.channel} is live`, {
						body: [c.title, c.game].filter(Boolean).join(' · '),
						icon: c.thumbnail_url ?? undefined
					});
					n.onclick = () => (window.focus(), goto(`/${c.channel}`));
				}
			}
			followed = next;
			loaded = true;
			refreshFailed = failed;
			if (!failed) lastRefreshedAt = Date.now();
		} catch {
			// PocketBase unreachable: keep showing the last good list and say so
			refreshFailed = true;
		} finally {
			refreshing = false;
		}
	}

	onMount(() => {
		// the landing page needs no clock or polling; logging in navigates back here and remounts
		if (!auth.isValid || !auth.user) {
			getSignupOpen().then((open) => (signupOpen = open));
			return;
		}
		refreshFollowed();
		const tick = setInterval(() => (now = Date.now()), 1000);
		// ponytail: polling instead of a websocket/live-update push; fine at this scale
		const poll = setInterval(refreshFollowed, 30000);
		return () => {
			clearInterval(tick);
			clearInterval(poll);
		};
	});
</script>

{#snippet labelDots(labels: Label[])}
	<div class="flex flex-wrap gap-x-2 text-xs text-fg2">
		{#each labels as l (l.id)}
			<span class="flex items-center gap-1"
				><span class="h-2.5 w-2.5 shrink-0 rounded-full" style:background={l.color}></span>{l.name}</span
			>
		{/each}
	</div>
{/snippet}

{#snippet groupHeading(group: Group, tag: 'h2' | 'h3')}
	{#if group.name}
		<svelte:element this={tag} class="mb-3 mt-6 flex items-center gap-2 text-base font-bold">
			{#if group.color}
				<span class="h-2.5 w-2.5 shrink-0 rounded-full" style:background={group.color}></span>
			{/if}
			<span class="min-w-0 break-words" class:text-fg2={!group.key}>{group.name}</span>
			<span class="font-normal text-fg2">&middot; {group.channels.length}</span>
		</svelte:element>
	{/if}
{/snippet}

{#snippet toggleButton(pressed: boolean, onclick: () => void, text: string)}
	<button
		aria-pressed={pressed}
		{onclick}
		class="min-h-11 border-b-2 sm:min-h-0 sm:py-1 {pressed
			? 'border-accent font-semibold text-fg'
			: 'border-transparent text-fg2 hover:text-fg'}">{text}</button
	>
{/snippet}

{#if auth.isValid}
	<div class="min-h-screen bg-page text-fg">
		<Header />

		<main class="px-4 py-6 sm:px-8 sm:py-8">
			<div class="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
				<div class="min-w-0">
					<h1 class="text-2xl font-bold">Live now</h1>
					<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg2">
						{#if loaded && followed.length}
							<p>
								{liveFollowed.length} of {followed.length} followed channel{followed.length === 1
									? ''
									: 's'}{#if lastRefreshedAt !== null}{' '}&middot; refreshed {refreshedSecondsAgo}s ago{/if}
							</p>
						{/if}
						<div role="status">
							{#if refreshFailed}
								<button
									onclick={refreshFollowed}
									class="flex min-h-11 items-center gap-1.5 rounded bg-field px-2 py-0.5 hover:bg-skel2 sm:min-h-0"
								>
									<span class="h-1.5 w-1.5 rounded-full bg-danger"></span>
									{loaded ? "Couldn't refresh — try again" : "Couldn't load your channels — try again"}
								</button>
							{:else if !loaded}
								<p>Loading followed channels…</p>
							{/if}
						</div>
					</div>
				</div>
				{#if liveFollowed.length}
					<div
						role="group"
						aria-label="Group live channels"
						class="flex items-center gap-4 text-sm font-medium"
					>
						<span class="text-fg2" aria-hidden="true">Group by</span>
						{@render toggleButton(liveGroup === 'none', () => (liveGroup = 'none'), 'None')}
						{@render toggleButton(liveGroup === 'label', () => (liveGroup = 'label'), 'Label')}
						{@render toggleButton(liveGroup === 'game', () => (liveGroup = 'game'), 'Game')}
					</div>
				{/if}
			</div>

			{#if !loaded && !refreshFailed}
				<div class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5" aria-hidden="true">
					{#each { length: 4 } as _}
						<div class="overflow-hidden rounded border border-line2 bg-panel">
							<div class="aspect-video bg-skel motion-safe:animate-pulse"></div>
							<div class="flex flex-col gap-2 p-3">
								<div class="h-3.5 w-4/5 rounded bg-skel"></div>
								<div class="h-3.5 w-1/2 rounded bg-skel"></div>
							</div>
						</div>
					{/each}
				</div>
			{:else if loaded && !followed.length}
				<p class="text-sm text-fg2">
					You don't follow any channels yet. Search for a channel and press Follow on its page.
				</p>
			{:else if loaded && !liveFollowed.length}
				<p class="text-sm text-fg2">None of your followed channels are live right now.</p>
			{/if}

			{#if liveFollowed.length}
				{#each groupsOf(liveFollowed, liveGroup) as group (group.key)}
					{@render groupHeading(group, 'h2')}
					<div class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5">
						{#each group.channels as { channel, labels, thumbnail_url, title, game, viewers, started_at }}
							<a
								href="/{channel}"
								class="group flex flex-col overflow-hidden rounded border border-line2 bg-panel"
							>
								<div class="relative aspect-video w-full bg-skel">
									{#if thumbnail_url}
										<img
											src={thumbnail_url}
											alt=""
											width="440"
											height="248"
											class="h-full w-full object-cover"
										/>
									{/if}
									<!-- hidden from AT: the section already says live, and a ticking uptime would change the link name every second -->
									<span
										aria-hidden="true"
										class="absolute left-2 top-2 rounded bg-accent px-1.5 py-0.5 text-xs font-bold uppercase text-page"
										>Live</span
									>
									{#if started_at}
										<span
											aria-hidden="true"
											class="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-xs text-white"
											>{formatUptime(started_at, now)}</span
										>
									{/if}
								</div>
								<div class="flex min-w-0 flex-col gap-1 p-3">
									{#if title}
										<p class="line-clamp-2 break-words text-sm font-semibold group-hover:text-accent">
											{title}
										</p>
									{/if}
									<p class="truncate text-sm text-fg2">
										{channel}{#if game}{' '}&middot; {game}{/if}
									</p>
									{#if viewers !== null}
										<p class="text-xs font-semibold text-accent">
											{formatViewers(viewers)} viewers
										</p>
									{/if}
									{#if labels.length}{@render labelDots(labels)}{/if}
								</div>
							</a>
						{/each}
					</div>
				{/each}
			{/if}

			{#if offlineFollowed.length}
				<div class="mt-10 border-t border-line2 pt-6">
					<div class="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
						<div>
							<h2 class="text-xl font-bold">Offline</h2>
							<p class="mt-1 text-sm text-fg2">
								{offlineFollowed.length} followed channel{offlineFollowed.length === 1 ? '' : 's'}
							</p>
						</div>
						<div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
							<label
								class="flex min-h-11 cursor-pointer items-center gap-2 text-fg2 hover:text-fg sm:min-h-0"
							>
								<input type="checkbox" bind:checked={offlineGroupByLabel} class="accent-accent" />
								Group by label
							</label>
							<div role="group" aria-label="Sort offline channels" class="flex gap-4">
								{@render toggleButton(offlineSort === 'recent', () => (offlineSort = 'recent'), 'Recently on')}
								{@render toggleButton(offlineSort === 'az', () => (offlineSort = 'az'), 'A–Z')}
							</div>
						</div>
					</div>
					{#each groupsOf(sortedOfflineFollowed, offlineGroupByLabel ? 'label' : 'none') as group (group.key)}
						{@render groupHeading(group, 'h3')}
						<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
							{#each group.channels as { channel, labels, thumbnail_url }}
								<a
									href="/{channel}"
									class="flex min-w-0 items-center gap-3 border-b border-line2 py-3 pr-4 hover:text-accent"
								>
									{#if thumbnail_url}
										<img
											src={thumbnail_url}
											alt=""
											width="36"
											height="36"
											loading="lazy"
											decoding="async"
											class="h-9 w-9 shrink-0 rounded-full object-cover"
										/>
									{:else}
										<div class="h-9 w-9 shrink-0 rounded-full bg-skel"></div>
									{/if}
									<div class="min-w-0">
										<span class="block truncate font-semibold">{channel}</span>
										{#if labels.length}{@render labelDots(labels)}{/if}
									</div>
								</a>
							{/each}
						</div>
					{/each}
				</div>
			{/if}
		</main>
	</div>
{:else}
	<div class="flex min-h-screen flex-col bg-page text-fg">
		<header class="flex items-center gap-4 bg-panel px-4 py-3 sm:px-8 sm:py-4">
			<a href="/" class="text-xl font-black tracking-tight lowercase"
				>streamwatch<span class="text-accent">.</span></a
			>
			<div class="ml-auto flex items-center gap-2">
				<a href="/login" class="rounded px-3 py-2.5 text-sm font-medium text-fg2 hover:text-fg"
					>Log in</a
				>
				{#if signupOpen}
					<a
						href="/register"
						class="rounded border border-line2 px-3 py-2.5 text-sm font-medium text-fg2 hover:bg-field"
						>Sign up</a
					>
				{/if}
			</div>
		</header>

		<main class="flex flex-1 flex-col justify-center px-4 py-14 sm:px-8 sm:py-24">
			<form onsubmit={(e) => (e.preventDefault(), watch())} class="mx-auto w-full max-w-5xl">
				<h1 class="display">
					<span class="block">Watch</span>
					<span class="slot {inputInvalid ? 'invalid' : ''} {inputValue.length > 14 ? 'long' : ''}">
						<input
							bind:value={inputValue}
							oninput={() => (inputInvalid = false)}
							aria-invalid={inputInvalid}
							aria-label="Channel name or twitch.tv URL"
							aria-describedby="watch-hint"
							autocomplete="off"
							spellcheck="false"
							class="field"
						/>
						{#if !inputValue}
							<span class="ghost" aria-hidden="true"
								><span class="roll"><span>your favourite streamer</span><span>twitch.tv/hexline</span><span>any channel</span><span>your favourite streamer</span></span></span
							>
						{/if}
					</span>
					<span class="block text-fg2">through your own box.</span>
				</h1>
				<div class="mt-8 flex flex-col gap-4 sm:mt-10 sm:flex-row sm:items-center sm:justify-between">
					<div class="flex flex-col gap-1">
						<p class="text-base text-fg sm:text-lg">No ads, no tracking, no account required to watch.</p>
						<p id="watch-hint" aria-live="polite" class="text-sm {inputInvalid ? 'text-danger' : 'text-fg2'}">
							{#if inputInvalid}
								That isn't a channel name or twitch.tv link. Channel names use only letters, numbers
								and underscores.
							{:else}
								Paste a link like <span class="font-semibold text-fg">twitch.tv/hexline</span> or
								just type the channel name.
							{/if}
						</p>
					</div>
					<button type="submit" class="min-h-12 shrink-0 rounded bg-accent px-6 text-base font-bold text-page hover:opacity-90">
						{channelFrom(inputValue) ? `Watch ${channelFrom(inputValue)}` : 'Watch'}
					</button>
				</div>
			</form>
		</main>
	</div>
{/if}

<style>
	/* the headline carries the search field; it types at display size */
	.display { font-size: clamp(2.5rem, 8.5vw, 6rem); font-weight: 700; line-height: 1; letter-spacing: -0.035em; }
	/* a real field box at display size; fixed height so nothing shifts when text shrinks */
	.slot { --h: 1.3em; position: relative; display: flex; align-items: center; height: var(--h); margin: 0.1em 0 0.14em; padding: 0 0.22em; overflow: hidden;
		border: 1px solid var(--line2); border-radius: 4px; background: var(--field); cursor: text;
		transition: border-color 200ms cubic-bezier(0.16, 1, 0.3, 1); }
	.slot:hover { border-color: var(--line); }
	.slot:focus-within { border-color: var(--accent); }
	.slot.invalid { border-color: var(--danger); }
	/* pasted URLs drop to a size that fits, so the start doesn't scroll away */
	.slot.long .field { font-size: 0.55em; }
	.field { display: block; width: 100%; padding: 0; background: transparent; color: var(--accent); font: inherit; line-height: var(--h); letter-spacing: inherit; outline: none; caret-color: var(--accent); }

	/* rolling example text while the field is empty; each line gets the full box height so descenders never spill into view */
	.ghost { position: absolute; top: 0; left: 0.22em; right: 0.22em; height: var(--h); overflow: hidden; pointer-events: none; color: var(--fg3); opacity: 0.6; }
	.roll { display: flex; flex-direction: column; animation: roll 9s cubic-bezier(0.83, 0, 0.17, 1) infinite; }
	.roll > span { display: block; height: var(--h); line-height: var(--h); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	@keyframes roll {
		0%, 28% { transform: translateY(0); }
		33%, 61% { transform: translateY(-25%); }
		66%, 94% { transform: translateY(-50%); }
		100% { transform: translateY(-75%); }
	}
	@media (prefers-reduced-motion: reduce) {
		.roll { animation: none; }
	}
	/* narrow screens: smaller example text so the longest one fits; --h re-resolves at this size */
	@media (max-width: 639px) {
		.ghost { font-size: 0.62em; --h: calc(1.3em / 0.62); }
	}
</style>
