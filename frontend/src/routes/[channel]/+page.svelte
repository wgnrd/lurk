<script lang="ts">
	import { page } from '$app/state';
	import { onDestroy, onMount } from 'svelte';
	import { addWatched } from '$lib/watched';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import { formatViewers, formatUptime } from '$lib/format';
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
	}

	let channel = $derived(page.params.channel.toLowerCase());

	let meta = $state<Meta | null>(null);
	let quality = $state('best');
	let theater = $state(false);
	let followId = $state<string | null>(null);
	let now = $state(Date.now());
	let metaInterval: ReturnType<typeof setInterval>;

	async function refreshMeta() {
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

	onMount(() => {
		addWatched(channel);
		refreshMeta();
		loadFollowState();
		metaInterval = setInterval(refreshMeta, 60_000);
		const tick = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(tick);
	});

	onDestroy(() => clearInterval(metaInterval));
</script>

{#key channel}
	<div class="flex h-screen flex-col bg-neutral-50 text-neutral-900">
		<Header />
		<div class="flex min-h-0 flex-1 flex-col md:flex-row">
			<div class="flex min-h-0 min-w-0 flex-1 flex-col">
				<div class="relative min-h-[40vh] flex-1 border-2 border-neutral-900 bg-black md:min-h-0">
					<Player {channel} bind:quality bind:theater />
					{#if meta?.is_live}
						<div class="pointer-events-none absolute left-3 top-3 flex gap-2">
							<span class="rounded bg-red-600 px-2 py-1 text-xs font-bold uppercase text-white"
								>Live</span
							>
							{#if meta.started_at}
								<span class="rounded bg-black/70 px-2 py-1 font-mono text-xs text-white"
									>{formatUptime(meta.started_at, now)}</span
								>
							{/if}
							<span class="rounded bg-black/70 px-2 py-1 text-xs text-white">{quality}</span>
						</div>
					{/if}
				</div>
				<div
					class="flex flex-wrap items-center justify-between gap-3 border-b-2 border-neutral-900 bg-white px-4 py-3"
				>
					<div class="flex min-w-0 items-center gap-3">
						{#if meta?.avatar_url}
							<img src={meta.avatar_url} alt="" class="h-10 w-10 shrink-0 rounded-full" />
						{/if}
						<div class="min-w-0">
							<p class="truncate font-bold">{meta?.title ?? channel}</p>
							<p class="truncate text-sm text-neutral-500">
								{channel}{#if meta?.game}
									&middot; {meta.game}{/if}
								{#if meta?.viewers != null}
									&middot; <span class="font-semibold text-red-600"
										>{formatViewers(meta.viewers)} viewers</span
									>{/if}
								{#if meta?.channel_not_found}
									Channel not found{/if}
							</p>
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<span
							class="cursor-default rounded border-2 border-neutral-900 px-3 py-1.5 text-sm font-medium text-neutral-400"
							>Multi-view</span
						>
						<span
							class="cursor-default rounded border-2 border-neutral-900 px-3 py-1.5 text-sm font-medium text-neutral-400"
							>Record</span
						>
						{#if auth.isValid}
							<button
								onclick={toggleFollow}
								class="rounded px-3 py-1.5 text-sm font-bold {followId
									? 'border-2 border-neutral-900 text-neutral-600 hover:bg-neutral-100'
									: 'bg-red-600 text-white hover:opacity-90'}"
							>
								{followId ? 'Following' : 'Follow'}
							</button>
						{/if}
					</div>
				</div>
			</div>
			<div class="h-[40vh] w-full border-t-2 {theater ? 'hidden' : ''} border-neutral-900 md:h-auto md:w-96 md:border-l-2 md:border-t-0">
				<Chat {channel} />
			</div>
		</div>
	</div>
{/key}
