<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { addWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import AccountMenu from '$lib/AccountMenu.svelte';

	interface Meta {
		is_live: boolean;
		title: string | null;
		game: string | null;
		viewers: number | null;
		thumbnail_url: string | null;
		channel_not_found: boolean;
	}

	let { channel }: { channel: string } = $props();

	let meta = $state<Meta | null>(null);
	let interval: ReturnType<typeof setInterval>;
	let searchValue = $state('');
	let followId = $state<string | null>(null);

	async function refresh() {
		const res = await fetch(`/meta/${channel}`);
		if (res.ok) meta = await res.json();
	}

	async function loadFollowState() {
		if (!auth.isValid || !auth.user) {
			followId = null;
			return;
		}
		try {
			const record = await pb
				.collection('follows')
				.getFirstListItem(`user="${auth.user.id}" && channel="${channel}"`);
			followId = record.id;
		} catch {
			followId = null;
		}
	}

	async function toggleFollow() {
		if (!auth.isValid || !auth.user) return;
		if (followId) {
			await pb.collection('follows').delete(followId);
			followId = null;
		} else {
			const record = await pb.collection('follows').create({ user: auth.user.id, channel });
			followId = record.id;
		}
	}

	function search() {
		const trimmed = searchValue.trim().toLowerCase();
		if (trimmed && trimmed !== channel) goto(`/${trimmed}`);
		searchValue = '';
	}

	onMount(() => {
		addWatched(channel);
		refresh();
		loadFollowState();
		interval = setInterval(refresh, 60_000);
	});

	onDestroy(() => clearInterval(interval));
</script>

<div class="flex items-center gap-3 border-b border-neutral-800 bg-neutral-900 px-4 py-3">
	<a href="/" class="text-lg font-bold text-twitch hover:opacity-90">streamwatch</a>
	{#if meta?.thumbnail_url}
		<img src={meta.thumbnail_url} alt={channel} class="h-10 w-10 rounded-full" />
	{/if}
	<div class="min-w-0 flex-1">
		<div class="flex items-center gap-2">
			<span class="font-semibold">{channel}</span>
			{#if meta?.is_live}
				<span class="rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase">Live</span>
			{/if}
			{#if auth.isValid}
				<button
					onclick={toggleFollow}
					class="rounded px-1.5 py-0.5 text-xs font-bold uppercase {followId
						? 'bg-neutral-700 hover:bg-neutral-600'
						: 'bg-twitch hover:opacity-90'}"
				>
					{followId ? 'Following' : 'Follow'}
				</button>
			{/if}
		</div>
		{#if meta?.is_live}
			<div class="truncate text-sm text-neutral-400">
				{meta.title} · {meta.game ?? 'No category'} · {meta.viewers?.toLocaleString()} viewers
			</div>
		{:else if meta?.channel_not_found}
			<div class="text-sm text-neutral-500">Channel not found</div>
		{:else}
			<div class="text-sm text-neutral-500">Offline</div>
		{/if}
	</div>
	<form onsubmit={(e) => (e.preventDefault(), search())} class="flex shrink-0 gap-2">
		<input
			bind:value={searchValue}
			placeholder="Search channel…"
			class="w-32 rounded border border-neutral-700 bg-neutral-800 px-2 py-1 text-sm outline-none focus:border-twitch sm:w-48"
		/>
		<button
			type="submit"
			class="rounded bg-twitch px-3 py-1 text-sm font-semibold text-white hover:opacity-90"
		>
			Watch
		</button>
	</form>
	<AccountMenu />
</div>
