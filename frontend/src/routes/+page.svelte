<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import Header from '$lib/Header.svelte';
	import { formatViewers, formatUptime } from '$lib/format';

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

	const landingPoints = [
		{ stat: '0', title: 'Ads', body: "Twitch's ads never reach your browser — the node fetches streams directly." },
		{ stat: '1', title: 'Hop', body: 'Video comes straight from Twitch through your box, nothing else in between.' },
		{ stat: 'Off', title: 'Tracking', body: 'No analytics, no cookies for viewers. Sign in only if you want to follow channels.' }
	];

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
		<h2 class="mb-2 text-sm font-bold text-neutral-500">{title}</h2>
		<ul class="flex flex-col gap-1">
			{#each items as { channel, is_live, thumbnail_url }}
				<li>
					<a
						href="/{channel}"
						class="flex items-center justify-between border border-neutral-300 bg-white px-3 py-2 hover:border-neutral-900"
					>
						<span class="flex items-center gap-2">
							{#if thumbnail_url}
								<img src={thumbnail_url} alt="" class="h-8 w-8 rounded object-cover" />
							{/if}
							{channel}
						</span>
						{#if is_live}
							<span class="bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase text-white">Live</span>
						{:else}
							<span class="bg-neutral-200 px-1.5 py-0.5 text-xs font-bold uppercase text-neutral-500"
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
		<Header />

		<main class="px-8 py-8">
			<div class="mb-6 flex items-center justify-between">
				<h1 class="flex items-baseline gap-3 text-3xl font-black">
					Live now
					<span class="text-base font-normal text-neutral-500">
						{liveFollowed.length} of {followed.length} followed channels &middot; refreshed {refreshedSecondsAgo}s
						ago
					</span>
				</h1>
				<div class="flex overflow-hidden rounded border-2 border-neutral-900 text-sm font-medium">
					<span class="bg-neutral-900 px-3 py-1.5 text-white">Followed</span>
					<span class="cursor-default border-l-2 border-neutral-900 px-3 py-1.5 text-neutral-400"
						>Categories</span
					>
					<span class="cursor-default border-l-2 border-neutral-900 px-3 py-1.5 text-neutral-400"
						>Local DVR</span
					>
				</div>
			</div>

			{#if liveFollowed.length}
				<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
					{#each liveFollowed as { channel, thumbnail_url, title, game, viewers, started_at }}
						<a
							href="/{channel}"
							class="group flex flex-col overflow-hidden rounded border-2 border-neutral-900 bg-white"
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
										>{formatUptime(started_at, now)}</span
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
				<div class="mt-10 border-t-2 border-neutral-900 pt-6">
					<div class="mb-4 flex items-center justify-between">
						<h2 class="flex items-baseline gap-3 text-2xl font-black">
							Offline
							<span class="text-base font-normal text-neutral-500">
								{offlineFollowed.length} followed channel{offlineFollowed.length === 1 ? '' : 's'}
								&middot; last seen from local cache
							</span>
						</h2>
						<div class="flex overflow-hidden rounded border-2 border-neutral-900 text-sm font-medium">
							<button
								onclick={() => (offlineSort = 'recent')}
								class="px-3 py-1.5 {offlineSort === 'recent'
									? 'bg-neutral-900 text-white'
									: 'text-neutral-400 hover:text-neutral-600'}">Recently on</button
							>
							<button
								onclick={() => (offlineSort = 'az')}
								class="border-l-2 border-neutral-900 px-3 py-1.5 {offlineSort === 'az'
									? 'bg-neutral-900 text-white'
									: 'text-neutral-400 hover:text-neutral-600'}">A&ndash;Z</button
							>
							<span class="cursor-default border-l-2 border-neutral-900 px-3 py-1.5 text-neutral-300"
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
	<div class="min-h-screen bg-neutral-50 text-neutral-900">
		<header class="flex items-center gap-4 border-b-2 border-neutral-900 bg-white px-8 py-4">
			<a href="/" class="text-xl font-black tracking-tight lowercase"
				>streamwatch<span class="text-red-600">.</span></a
			>
			<div class="ml-auto flex items-center gap-4">
				<a href="/login" class="text-sm font-bold hover:text-red-600">Log in</a>
				<a href="/register" class="bg-red-600 px-4 py-2 text-sm font-bold text-white hover:opacity-90"
					>Sign up</a
				>
			</div>
		</header>

		<section class="border-b-2 border-neutral-900 bg-white px-8 py-20">
			<div class="mx-auto max-w-3xl">
				<p class="text-xs font-bold uppercase tracking-widest text-neutral-500">
					Self-hosted Twitch client &middot; your hardware, your rules
				</p>
				<h1 class="mt-4 text-6xl font-black leading-none tracking-tight">
					Watch Twitch<br />through your own box.
				</h1>
				<p class="mt-5 max-w-xl text-lg leading-relaxed text-neutral-600">
					No ads, no tracking, no account required to watch. Search any channel and streamwatch
					pulls it straight through your node.
				</p>

				<form
					onsubmit={(e) => (e.preventDefault(), watch())}
					class="mt-10 flex max-w-2xl border-2 border-neutral-900 bg-white shadow-md"
				>
					<input
						bind:value={inputValue}
						placeholder="Channel name or twitch.tv URL"
						class="min-w-0 flex-1 px-6 py-5 text-xl text-neutral-900 outline-none placeholder:text-neutral-400"
					/>
					<button type="submit" class="bg-red-600 px-8 font-black text-white hover:opacity-90">
						Watch
					</button>
				</form>
				<p class="mt-3 text-sm text-neutral-500">
					Paste a link like <span class="font-semibold text-neutral-900">twitch.tv/hexline</span> or
					just type the channel name.
				</p>
			</div>
		</section>

		<section class="grid grid-cols-1 border-b-2 border-neutral-900 sm:grid-cols-3">
			{#each landingPoints as p}
				<div class="border-neutral-300 px-8 py-8 sm:border-r sm:last:border-r-0">
					<div class="text-3xl font-black tracking-tight">{p.stat}</div>
					<div class="mt-1 font-black">{p.title}</div>
					<div class="mt-1 max-w-xs text-sm text-neutral-500">{p.body}</div>
				</div>
			{/each}
		</section>

		<div class="px-8 py-4 text-xs text-neutral-500">
			Nothing on this page phones home. Requests leave only when you press Watch.
		</div>

		{#if watched.length}
			<div class="px-8 pb-16">
				{@render channelList('Previously watched', watched)}
			</div>
		{/if}
	</div>
{/if}
