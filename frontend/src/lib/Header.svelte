<script lang="ts">
	import { goto } from '$app/navigation';
	import { pb, auth } from '$lib/pocketbase.svelte';

	let searchValue = $state('');

	function search() {
		const trimmed = searchValue.trim().toLowerCase();
		if (trimmed) goto(`/${trimmed}`);
		searchValue = '';
	}

	function logout() {
		pb.authStore.clear();
	}
</script>

<header class="flex items-center gap-8 border-b-2 border-line bg-panel px-8 py-4">
	<a href="/" class="text-xl font-black tracking-tight lowercase"
		>streamwatch<span class="text-accent">.</span></a
	>
	<nav class="flex items-center gap-6 text-sm font-medium">
		<a href="/" class="border-b-2 border-danger pb-4 -mb-4 pt-1">Home</a>
		<span class="cursor-default pt-1 text-fg">Local library</span>
		<span class="cursor-default pt-1 text-fg">Node</span>
	</nav>
	<form onsubmit={(e) => (e.preventDefault(), search())} class="ml-auto max-w-sm flex-1">
		<input
			bind:value={searchValue}
			placeholder="Search"
			class="w-full rounded border border-line2 bg-field px-3 py-2 text-sm outline-none focus:border-line2"
		/>
	</form>
	{#if auth.isValid}
		<details class="relative shrink-0">
			<summary class="flex cursor-pointer list-none items-center gap-2">
				<span
					class="flex h-8 w-8 items-center justify-center rounded bg-fg text-xs font-bold text-page"
					>{(auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase()}</span
				>
				<span class="text-sm">{auth.user?.email?.split('@')[0]}</span>
			</summary>
			<div
				class="absolute right-0 z-10 mt-2 flex w-40 flex-col whitespace-nowrap rounded border border-line2 bg-panel px-3 py-2 text-sm shadow-lg"
			>
				<a href="/settings" class="py-1 hover:text-accent">Settings</a>
				<button onclick={logout} class="py-1 text-left hover:text-accent">Log out</button>
			</div>
		</details>
	{:else}
		<a href="/login" class="shrink-0 text-sm font-semibold hover:text-accent">Log in</a>
	{/if}
</header>
