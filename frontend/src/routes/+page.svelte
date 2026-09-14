<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import AccountMenu from '$lib/AccountMenu.svelte';

	type ChannelStatus = { channel: string; is_live: boolean };

	let inputValue = $state('');
	let watched = $state<ChannelStatus[]>([]);
	let followed = $state<ChannelStatus[]>([]);

	function watch() {
		const trimmed = inputValue.trim().toLowerCase();
		if (trimmed) goto(`/${trimmed}`);
	}

	async function withLiveBadges(channels: string[]): Promise<ChannelStatus[]> {
		const statuses = channels.map((channel) => ({ channel, is_live: false }));
		await Promise.all(
			statuses.map(async (status) => {
				const res = await fetch(`/meta/${status.channel}`);
				if (res.ok) status.is_live = (await res.json()).is_live;
			})
		);
		return statuses;
	}

	onMount(async () => {
		if (auth.isValid && auth.user) {
			const follows = await pb
				.collection('follows')
				.getFullList({ filter: `user="${auth.user.id}"` });
			followed = await withLiveBadges(follows.map((f) => f.channel));
		} else {
			watched = await withLiveBadges(getWatched());
		}
	});
</script>

{#snippet channelList(title: string, items: ChannelStatus[])}
	<div class="w-full max-w-sm">
		<h2 class="mb-2 text-sm font-semibold text-neutral-400">{title}</h2>
		<ul class="flex flex-col gap-1">
			{#each items as { channel, is_live }}
				<li>
					<a
						href="/{channel}"
						class="flex items-center justify-between rounded border border-neutral-800 bg-neutral-900 px-3 py-2 hover:border-twitch"
					>
						<span>{channel}</span>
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
	<div class="fixed right-4 top-4">
		<AccountMenu />
	</div>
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
			{@render channelList('Followed channels', followed)}
		{/if}
	{:else if watched.length}
		{@render channelList('Previously watched', watched)}
	{/if}
</div>
