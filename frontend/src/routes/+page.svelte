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

	let liveFollowed = $derived(followed.filter((c) => c.is_live));
	let offlineFollowed = $derived(followed.filter((c) => !c.is_live));

	function watch() {
		const trimmed = inputValue.trim().toLowerCase();
		if (trimmed) goto(`/${trimmed}`);
	}

	function formatViewers(count: number): string {
		return new Intl.NumberFormat('en', { notation: 'compact' }).format(count);
	}

	function formatUptime(startedAt: string): string {
		const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000));
		const h = Math.floor(seconds / 3600);
		const m = Math.floor((seconds % 3600) / 60);
		const s = seconds % 60;
		return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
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

	onMount(async () => {
		if (auth.isValid && auth.user) {
			const follows = await pb
				.collection('follows')
				.getFullList({ filter: `user="${auth.user.id}"` });
			followed = await withMeta(follows.map((f) => f.channel));
		} else {
			watched = await withMeta(getWatched());
		}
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

	{#if auth.isValid}
		{#if followed.length}
			<div class="w-full max-w-6xl">
				<h2 class="mb-4 text-2xl font-bold">
					Live now
					<span class="text-base font-normal text-neutral-400">
						{liveFollowed.length} of {followed.length} followed channels
					</span>
				</h2>
				{#if liveFollowed.length}
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
						{#each liveFollowed as { channel, thumbnail_url, title, game, viewers, started_at }}
							<a
								href="/{channel}"
								class="group flex flex-col overflow-hidden rounded border border-neutral-800 bg-neutral-900 hover:border-twitch"
							>
								<div class="relative aspect-video w-full bg-neutral-800">
									{#if thumbnail_url}
										<img src={thumbnail_url} alt="" class="h-full w-full object-cover" />
									{/if}
									<span
										class="absolute left-2 top-2 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase"
										>Live</span
									>
									{#if started_at}
										<span
											class="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-xs"
											>{formatUptime(started_at)}</span
										>
									{/if}
								</div>
								<div class="flex flex-col gap-1 p-3">
									{#if title}
										<p class="line-clamp-2 text-sm font-semibold">{title}</p>
									{/if}
									<p class="text-sm text-neutral-400">
										{channel}{#if game}
											&middot; {game}{/if}
									</p>
									{#if viewers !== null}
										<p class="text-xs font-semibold text-red-500">
											{formatViewers(viewers)} viewers
										</p>
									{/if}
								</div>
							</a>
						{/each}
					</div>
				{/if}
			</div>
			{#if offlineFollowed.length}
				<div class="mt-8 w-full max-w-6xl border-t border-neutral-800 pt-6">
					<h2 class="mb-4 text-2xl font-bold">
						Offline
						<span class="text-base font-normal text-neutral-400">
							{offlineFollowed.length} followed channel{offlineFollowed.length === 1 ? '' : 's'}
						</span>
					</h2>
					<div class="grid grid-cols-2 sm:grid-cols-4">
						{#each offlineFollowed as { channel, thumbnail_url }}
							<a
								href="/{channel}"
								class="flex items-center gap-3 border-b border-neutral-800 py-3 pr-4 hover:text-twitch"
							>
								{#if thumbnail_url}
									<img src={thumbnail_url} alt="" class="h-8 w-8 rounded object-cover" />
								{:else}
									<div class="h-8 w-8 rounded bg-neutral-800"></div>
								{/if}
								<span class="font-semibold">{channel}</span>
							</a>
						{/each}
					</div>
				</div>
			{/if}
		{/if}
	{:else if watched.length}
		{@render channelList('Previously watched', watched)}
	{/if}
</div>
