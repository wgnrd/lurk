<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';

	type ChannelStatus = {
		channel: string;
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
	let watched = $state<ChannelStatus[]>([]);
	let followed = $state<ChannelStatus[]>([]);
	let offlineSort = $state<'recent' | 'az'>('recent');
	let now = $state(Date.now());
	let lastRefreshedAt = $state(Date.now());

	let liveFollowed = $derived(followed.filter((c) => c.is_live));
	let offlineFollowed = $derived(followed.filter((c) => !c.is_live));
	let sortedOfflineFollowed = $derived(
		offlineSort === 'az'
			? [...offlineFollowed].sort((a, b) => a.channel.localeCompare(b.channel))
			: offlineFollowed
	);
	let refreshedSecondsAgo = $derived(Math.max(0, Math.floor((now - lastRefreshedAt) / 1000)));

	function watch() {
		const trimmed = inputValue.trim().toLowerCase();
		if (trimmed) goto(`/${trimmed}`);
	}

	function formatViewers(count: number): string {
		return new Intl.NumberFormat('en', { notation: 'compact' }).format(count);
	}

	function formatUptime(startedAt: string): string {
		const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
		const h = Math.floor(seconds / 3600);
		const m = Math.floor((seconds % 3600) / 60);
		const s = seconds % 60;
		return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
	}

	function initials(email: string): string {
		return email.split('@')[0].slice(0, 2).toUpperCase();
	}

	async function withMeta(channels: string[]): Promise<ChannelStatus[]> {
		const statuses = channels.map((channel) => ({ channel, ...EMPTY_STATUS }));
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
		const follows = await pb.collection('follows').getFullList({ filter: `user="${auth.user.id}"` });
		followed = await withMeta(follows.map((f) => f.channel));
		lastRefreshedAt = Date.now();
	}

	function logout() {
		pb.authStore.clear();
	}

	onMount(() => {
		if (auth.isValid && auth.user) {
			refreshFollowed();
		} else {
			withMeta(getWatched()).then((r) => (watched = r));
		}
		const tick = setInterval(() => (now = Date.now()), 1000);
		// ponytail: polling instead of a websocket/live-update push; fine at this scale
		const poll = setInterval(refreshFollowed, 30000);
		return () => {
			clearInterval(tick);
			clearInterval(poll);
		};
	});
</script>

{#snippet channelList(title: string, items: ChannelStatus[])}
	<div class="w-full max-w-sm">
		<h2 class="mb-2 text-sm font-semibold text-neutral-400">{title}</h2>
		<ul class="flex flex-col gap-1">
			{#each items as { channel, is_live, thumbnail_url }}
				<li>
					<a
						href="/{channel}"
						class="flex items-center justify-between rounded border border-neutral-800 bg-neutral-900 px-3 py-2 hover:border-twitch"
					>
						<span class="flex items-center gap-2">
							{#if thumbnail_url}
								<img src={thumbnail_url} alt="" class="h-8 w-8 rounded object-cover" />
							{/if}
							{channel}
						</span>
						{#if is_live}
							<span class="rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase">Live</span>
						{:else}
							<span class="rounded bg-neutral-700 px-1.5 py-0.5 text-xs font-bold uppercase"
								>Offline</span
							>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

{#if auth.isValid}
	<div class="min-h-screen bg-neutral-50 text-neutral-900">
		<header class="flex items-center gap-8 border-b border-neutral-200 bg-white px-8 py-4">
			<a href="/" class="text-xl font-black tracking-tight lowercase"
				>streamwatch<span class="text-red-600">.</span></a
			>
			<nav class="flex items-center gap-6 text-sm font-medium">
				<a href="/" class="border-b-2 border-red-600 pb-4 -mb-4 pt-1">Home</a>
				<span class="cursor-default pt-1 text-neutral-900">Following</span>
				<span class="cursor-default pt-1 text-neutral-900">Browse</span>
				<span class="cursor-default pt-1 text-neutral-900">Local library</span>
				<span class="cursor-default pt-1 text-neutral-900">Node</span>
			</nav>
			<form
				onsubmit={(e) => (e.preventDefault(), watch())}
				class="ml-auto flex-1 max-w-sm"
			>
				<input
					bind:value={inputValue}
					placeholder="Search"
					class="w-full rounded border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm outline-none focus:border-neutral-400"
				/>
			</form>
			<details class="relative shrink-0">
				<summary class="flex cursor-pointer list-none items-center gap-2">
					<span
						class="flex h-8 w-8 items-center justify-center rounded bg-neutral-900 text-xs font-bold text-white"
						>{initials(auth.user?.email ?? '??')}</span
					>
					<span class="text-sm">{auth.user?.email?.split('@')[0]}</span>
				</summary>
				<div
					class="absolute right-0 z-10 mt-2 flex w-40 flex-col whitespace-nowrap rounded border border-neutral-200 bg-white px-3 py-2 text-sm shadow-lg"
				>
					<a href="/settings" class="py-1 hover:text-red-600">Settings</a>
					<button onclick={logout} class="py-1 text-left hover:text-red-600">Log out</button>
				</div>
			</details>
		</header>

		<main class="px-8 py-8">
			<div class="mb-6 flex items-center justify-between">
				<h1 class="flex items-baseline gap-3 text-3xl font-black">
					Live now
					<span class="text-base font-normal text-neutral-500">
						{liveFollowed.length} of {followed.length} followed channels &middot; refreshed {refreshedSecondsAgo}s
						ago
					</span>
				</h1>
				<div class="flex overflow-hidden rounded border border-neutral-300 text-sm font-medium">
					<span class="bg-neutral-900 px-3 py-1.5 text-white">Followed</span>
					<span class="cursor-default border-l border-neutral-300 px-3 py-1.5 text-neutral-400"
						>Categories</span
					>
					<span class="cursor-default border-l border-neutral-300 px-3 py-1.5 text-neutral-400"
						>Local DVR</span
					>
				</div>
			</div>

			{#if liveFollowed.length}
				<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
					{#each liveFollowed as { channel, thumbnail_url, title, game, viewers, started_at }}
						<a
							href="/{channel}"
							class="group flex flex-col overflow-hidden rounded border border-neutral-200 bg-white hover:border-neutral-400"
						>
							<div class="relative aspect-video w-full bg-neutral-200">
								{#if thumbnail_url}
									<img src={thumbnail_url} alt="" class="h-full w-full object-cover" />
								{/if}
								<span
									class="absolute left-2 top-2 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase text-white"
									>Live</span
								>
								{#if started_at}
									<span
										class="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-xs text-white"
										>{formatUptime(started_at)}</span
									>
								{/if}
							</div>
							<div class="flex flex-col gap-1 p-3">
								{#if title}
									<p class="line-clamp-2 text-sm font-semibold">{title}</p>
								{/if}
								<p class="text-sm text-neutral-500">
									{channel}{#if game}
										&middot; {game}{/if}
								</p>
								{#if viewers !== null}
									<p class="text-xs font-semibold text-red-600">
										{formatViewers(viewers)}
									</p>
								{/if}
							</div>
						</a>
					{/each}
				</div>
			{/if}

			{#if offlineFollowed.length}
				<div class="mt-10 border-t border-neutral-200 pt-6">
					<div class="mb-4 flex items-center justify-between">
						<h2 class="flex items-baseline gap-3 text-2xl font-black">
							Offline
							<span class="text-base font-normal text-neutral-500">
								{offlineFollowed.length} followed channel{offlineFollowed.length === 1 ? '' : 's'}
								&middot; last seen from local cache
							</span>
						</h2>
						<div class="flex overflow-hidden rounded border border-neutral-300 text-sm font-medium">
							<button
								onclick={() => (offlineSort = 'recent')}
								class="px-3 py-1.5 {offlineSort === 'recent'
									? 'bg-neutral-900 text-white'
									: 'text-neutral-400 hover:text-neutral-600'}">Recently on</button
							>
							<button
								onclick={() => (offlineSort = 'az')}
								class="border-l border-neutral-300 px-3 py-1.5 {offlineSort === 'az'
									? 'bg-neutral-900 text-white'
									: 'text-neutral-400 hover:text-neutral-600'}">A&ndash;Z</button
							>
							<span class="cursor-default border-l border-neutral-300 px-3 py-1.5 text-neutral-300"
								>Has VODs</span
							>
						</div>
					</div>
					<div class="grid grid-cols-2 sm:grid-cols-5">
						{#each sortedOfflineFollowed as { channel, thumbnail_url }}
							<a
								href="/{channel}"
								class="flex items-center gap-3 border-b border-neutral-200 py-3 pr-4 hover:text-red-600"
							>
								{#if thumbnail_url}
									<img src={thumbnail_url} alt="" class="h-9 w-9 rounded object-cover" />
								{:else}
									<div class="h-9 w-9 rounded bg-neutral-200"></div>
								{/if}
								<span class="font-semibold">{channel}</span>
							</a>
						{/each}
					</div>
				</div>
			{/if}
		</main>
	</div>
{:else}
	<div class="flex min-h-screen flex-col items-center gap-6 px-4 py-16">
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

		{#if watched.length}
			{@render channelList('Previously watched', watched)}
		{/if}
	</div>
{/if}
