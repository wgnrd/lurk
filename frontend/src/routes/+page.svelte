<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import Header from '$lib/Header.svelte';
	import { formatViewers, formatUptime, textOn, channelFrom } from '$lib/format';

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
	};

	const EMPTY_STATUS = {
		is_live: false,
		thumbnail_url: null,
		title: null,
		game: null,
		viewers: null,
		started_at: null
	};

	let inputValue = $state('');
	let followed = $state<ChannelStatus[]>([]);
	let offlineSort = $state<'recent' | 'az'>('recent');
	let groupByLabel = $state(false);
	let now = $state(Date.now());
	let lastRefreshedAt = $state(Date.now());

	let liveFollowed = $derived(followed.filter((c) => c.is_live));
	let offlineFollowed = $derived(followed.filter((c) => !c.is_live));
	let sortedOfflineFollowed = $derived(
		offlineSort === 'az'
			? [...offlineFollowed].sort((a, b) => a.channel.localeCompare(b.channel))
			: offlineFollowed
	);
	/** Split channels into one group per label (a channel appears under each of its labels), unlabeled last. */
	function groupsOf(channels: ChannelStatus[]): [Label | null, ChannelStatus[]][] {
		if (!groupByLabel) return [[null, channels]];
		const groups = new Map<string, [Label, ChannelStatus[]]>();
		const unlabeled: ChannelStatus[] = [];
		for (const c of channels) {
			if (!c.labels.length) unlabeled.push(c);
			for (const l of c.labels) {
				if (!groups.has(l.id)) groups.set(l.id, [l, []]);
				groups.get(l.id)![1].push(c);
			}
		}
		const sorted = [...groups.values()].sort((a, b) => a[0].name.localeCompare(b[0].name));
		return unlabeled.length ? [...sorted, [null, unlabeled]] : sorted;
	}
	let refreshedSecondsAgo = $derived(Math.max(0, Math.floor((now - lastRefreshedAt) / 1000)));

	let inputInvalid = $state(false);

	function watch() {
		const channel = channelFrom(inputValue);
		inputInvalid = !channel && inputValue.trim() !== '';
		if (channel) goto(`/${channel}`);
	}

	async function withMeta(
		follows: { channel: string; labels: Label[] }[]
	): Promise<ChannelStatus[]> {
		const statuses = follows.map((f) => ({ ...f, ...EMPTY_STATUS }));
		await Promise.all(
			statuses.map(async (status) => {
				const res = await fetch(`/meta/${status.channel}`);
				if (res.ok) Object.assign(status, await res.json());
			})
		);
		return statuses;
	}

	async function refreshFollowed() {
		if (!auth.user) return;
		const follows = await pb
			.collection('follows')
			.getFullList({ filter: `user="${auth.user.id}"`, expand: 'labels' });
		const next = await withMeta(
			follows.map((f) => ({ channel: f.channel, labels: f.expand?.labels ?? [] }))
		);
		// skip the first load (empty `followed`) so already-live channels don't all notify
		if (
			followed.length &&
			auth.user?.live_notifications &&
			typeof Notification !== 'undefined' &&
			Notification.permission === 'granted'
		) {
			const wasLive = new Set(followed.filter((c) => c.is_live).map((c) => c.channel));
			for (const c of next.filter((c) => c.is_live && !wasLive.has(c.channel))) {
				const n = new Notification(`${c.channel} is live`, {
					body: [c.title, c.game].filter(Boolean).join(' · '),
					icon: c.thumbnail_url ?? undefined
				});
				n.onclick = () => (window.focus(), goto(`/${c.channel}`));
			}
		}
		followed = next;
		lastRefreshedAt = Date.now();
	}

	onMount(() => {
		// the landing page needs no clock or polling; logging in navigates back here and remounts
		if (!auth.isValid || !auth.user) return;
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

{#snippet chips(labels: Label[])}
	<div class="flex flex-wrap gap-1">
		{#each labels as l (l.id)}
			<span
				class="rounded px-1.5 py-0.5 text-xs font-semibold"
				style:background={l.color}
				style:color={textOn(l.color)}>{l.name}</span
			>
		{/each}
	</div>
{/snippet}

{#snippet groupHeading(label: Label | null)}
	{#if groupByLabel}
		<h3 class="mb-3 mt-6 flex items-center gap-2 text-lg font-black">
			{#if label}
				<span class="h-3 w-3 rounded-full" style:background={label.color}></span>{label.name}
			{:else}
				<span class="text-fg2">Unlabeled</span>
			{/if}
		</h3>
	{/if}
{/snippet}

{#if auth.isValid}
	<div class="min-h-screen bg-page text-fg">
		<Header />

		<main class="px-8 py-8">
			<div class="mb-6 flex items-center justify-between">
				<h1 class="flex items-baseline gap-3 text-3xl font-black">
					Live now
					<span class="text-base font-normal text-fg2">
						{liveFollowed.length} of {followed.length} followed channels &middot; refreshed {refreshedSecondsAgo}s
						ago
					</span>
				</h1>
				<div class="flex overflow-hidden rounded border-2 border-line text-sm font-medium">
					<button
						onclick={() => (groupByLabel = !groupByLabel)}
						class="px-3 py-1.5 {groupByLabel
							? 'bg-fg text-page'
							: 'text-fg3 hover:text-fg2'}">Group by label</button
					>
				</div>
			</div>

			{#if liveFollowed.length}
				{#each groupsOf(liveFollowed) as [label, channels] (label?.id ?? '')}
					{@render groupHeading(label)}
					<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
						{#each channels as { channel, labels, thumbnail_url, title, game, viewers, started_at }}
							<a
								href="/{channel}"
								class="group flex flex-col overflow-hidden rounded border-2 border-line bg-panel"
							>
								<div class="relative aspect-video w-full bg-skel">
									{#if thumbnail_url}
										<img src={thumbnail_url} alt="" class="h-full w-full object-cover" />
									{/if}
									<span
										class="absolute left-2 top-2 rounded bg-accent px-1.5 py-0.5 text-xs font-bold uppercase text-page"
										>Live</span
									>
									{#if started_at}
										<span
											class="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-xs text-white"
											>{formatUptime(started_at, now)}</span
										>
									{/if}
								</div>
								<div class="flex flex-col gap-1 p-3">
									{#if title}
										<p class="line-clamp-2 text-sm font-semibold">{title}</p>
									{/if}
									<p class="text-sm text-fg2">
										{channel}{#if game}
											&middot; {game}{/if}
									</p>
									{#if viewers !== null}
										<p class="text-xs font-semibold text-accent">
											{formatViewers(viewers)}
										</p>
									{/if}
									{#if labels.length}{@render chips(labels)}{/if}
								</div>
							</a>
						{/each}
					</div>
				{/each}
			{/if}

			{#if offlineFollowed.length}
				<div class="mt-10 border-t-2 border-line pt-6">
					<div class="mb-4 flex items-center justify-between">
						<h2 class="flex items-baseline gap-3 text-2xl font-black">
							Offline
							<span class="text-base font-normal text-fg2">
								{offlineFollowed.length} followed channel{offlineFollowed.length === 1 ? '' : 's'}
							</span>
						</h2>
						<div class="flex overflow-hidden rounded border-2 border-line text-sm font-medium">
							<button
								onclick={() => (offlineSort = 'recent')}
								class="px-3 py-1.5 {offlineSort === 'recent'
									? 'bg-fg text-page'
									: 'text-fg3 hover:text-fg2'}">Recently on</button
							>
							<button
								onclick={() => (offlineSort = 'az')}
								class="border-l-2 border-line px-3 py-1.5 {offlineSort === 'az'
									? 'bg-fg text-page'
									: 'text-fg3 hover:text-fg2'}">A&ndash;Z</button
							>
						</div>
					</div>
					{#each groupsOf(sortedOfflineFollowed) as [label, channels] (label?.id ?? '')}
						{@render groupHeading(label)}
						<div class="grid grid-cols-2 sm:grid-cols-5">
							{#each channels as { channel, labels, thumbnail_url }}
								<a
									href="/{channel}"
									class="flex items-center gap-3 border-b border-line2 py-3 pr-4 hover:text-accent"
								>
									{#if thumbnail_url}
										<img src={thumbnail_url} alt="" class="h-9 w-9 rounded object-cover" />
									{:else}
										<div class="h-9 w-9 rounded bg-skel"></div>
									{/if}
									<div class="min-w-0">
										<span class="font-semibold">{channel}</span>
										{#if labels.length}{@render chips(labels)}{/if}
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
				<a
					href="/register"
					class="rounded border border-line2 px-3 py-2.5 text-sm font-medium text-fg2 hover:bg-field"
					>Sign up</a
				>
			</div>
		</header>

		<main class="flex-1 px-4 py-14 sm:px-8 sm:py-24">
			<div class="mx-auto max-w-3xl">
				<h1 class="text-4xl font-bold leading-tight tracking-tight sm:text-6xl sm:leading-none">
					Watch Twitch<br />through your own box.
				</h1>
				<p class="mt-5 max-w-xl text-base leading-relaxed text-fg2 sm:text-lg">
					No ads, no tracking, no account required to watch. Search any channel and streamwatch
					pulls it straight through your node.
				</p>

				<form
					onsubmit={(e) => (e.preventDefault(), watch())}
					class="mt-10 flex max-w-2xl overflow-hidden rounded border bg-field {inputInvalid
						? 'border-danger'
						: 'border-line2 focus-within:border-line'}"
				>
					<input
						bind:value={inputValue}
						oninput={() => (inputInvalid = false)}
						aria-invalid={inputInvalid}
						placeholder="Channel name or twitch.tv URL"
						aria-label="Channel name or twitch.tv URL"
						aria-describedby="watch-hint"
						autocomplete="off"
						spellcheck="false"
						class="min-w-0 flex-1 bg-transparent px-4 py-4 text-base text-fg outline-none sm:px-5 sm:text-lg"
					/>
					<button type="submit" class="bg-accent px-5 font-bold text-page hover:opacity-90 sm:px-8">
						Watch
					</button>
				</form>
				<p id="watch-hint" aria-live="polite" class="mt-3 text-sm {inputInvalid ? 'text-danger' : 'text-fg2'}">
					{#if inputInvalid}
						That isn't a channel name or twitch.tv link. Channel names use only letters, numbers
						and underscores.
					{:else}
						Paste a link like <span class="font-semibold text-fg">twitch.tv/hexline</span> or
						just type the channel name.
					{/if}
				</p>
			</div>
		</main>
	</div>
{/if}
