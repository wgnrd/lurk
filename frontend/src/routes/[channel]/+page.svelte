<script lang="ts">
	import { page } from '$app/state';
	import { onDestroy, onMount } from 'svelte';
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

	let channel = $derived(page.params.channel.toLowerCase());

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
			followLabels = record.labels ?? [];
		} catch {
			followId = null;
		}
		allLabels = await pb.collection('labels').getFullList<Label>({ sort: 'name' });
	}

	async function toggleLabel(id: string) {
		if (!followId) return;
		followLabels = followLabels.includes(id)
			? followLabels.filter((l) => l !== id)
			: [...followLabels, id];
		await pb.collection('follows').update(followId, { labels: followLabels });
	}

	async function createLabel() {
		if (!auth.user || !canCreateLabel) return;
		const label = await pb
			.collection('labels')
			.create<Label>({ user: auth.user.id, name: labelQuery.trim(), color: nextColor(allLabels) });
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
		if (!auth.isValid || !auth.user) return;
		if (followId) {
			await pb.collection('follows').delete(followId);
			followId = null;
			followLabels = [];
		} else {
			const record = await pb.collection('follows').create({ user: auth.user.id, channel });
			followId = record.id;
			if (auth.user.live_notifications) requestNotificationPermission();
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
	<div class="flex h-dvh flex-col bg-page text-fg">
		<Header />
		<div class="flex min-h-0 flex-1 flex-col wide:flex-row">
			<!-- stacked: video keeps 16:9 at full width, chat takes the rest (or video grows when chat is hidden) -->
			<div class="flex min-w-0 flex-col wide:min-h-0 wide:flex-1 {theater ? 'min-h-0 flex-1' : ''}">
				<div class="relative aspect-video border-2 border-line bg-black wide:aspect-auto wide:flex-1 {theater ? 'flex-1' : ''}">
					{#if offline && meta}
						<div class="absolute inset-0 overflow-y-auto">
							{#if meta.offline_image_url}
								<img src={meta.offline_image_url} alt="" class="absolute inset-0 h-full w-full object-cover opacity-30" />
							{/if}
							<div class="relative flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
								{#if meta.avatar_url}
									<img src={meta.avatar_url} alt="" class="h-20 w-20 rounded-full border-2 border-white/20" />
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
										<p class="text-xs uppercase text-neutral-400">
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
										class="rounded border border-neutral-700 bg-neutral-900/80 px-3 py-1 text-xs"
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
							<span class="rounded bg-black/70 px-2 py-1 text-xs text-white">{quality}</span>
						</div>
					{/if}
				</div>
				<div
					class="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line bg-panel px-4 py-3"
				>
					<div class="flex min-w-0 items-center gap-3">
						{#if meta?.avatar_url}
							<img src={meta.avatar_url} alt="" class="h-10 w-10 shrink-0 rounded-full" />
						{/if}
						<div class="min-w-0">
							<p class="truncate font-bold">{meta?.title ?? meta?.display_name ?? channel}</p>
							<p class="truncate text-sm text-fg2">
								{channel}{#if meta?.game}
									&middot; {meta.game}{/if}
								{#if meta?.viewers != null}
									&middot; <span class="font-semibold text-accent"
										>{formatViewers(meta.viewers)} viewers</span
									>{/if}
								{#if meta?.channel_not_found}
									Channel not found{/if}
							</p>
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<a
							href="/multiview?channels={channel}"
							class="rounded border-2 border-line px-3 py-1.5 text-sm font-medium text-fg2 hover:bg-field"
							>Multi-view</a
						>
						{#if followId}
							<details class="relative" ontoggle={placeLabels}>
								<summary
									class="flex cursor-pointer list-none items-center gap-1.5 rounded border-2 border-line px-3 py-1.5 text-sm font-medium text-fg2 hover:bg-field"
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
							<button
								onclick={toggleFollow}
								class="rounded px-3 py-1.5 text-sm font-bold {followId
									? 'border-2 border-line text-fg2 hover:bg-field'
									: 'bg-accent text-page hover:opacity-90'}"
							>
								{followId ? 'Following' : 'Follow'}
							</button>
						{/if}
					</div>
				</div>
			</div>
			<div class="min-h-0 w-full flex-1 border-t-2 {theater ? 'hidden' : ''} border-line wide:w-96 wide:flex-none wide:border-l-2 wide:border-t-0">
				<Chat {channel} onhide={() => (theater = true)} />
			</div>
		</div>
	</div>
{/key}
