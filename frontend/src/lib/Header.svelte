<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { pb, auth } from '$lib/pocketbase.svelte';
	import { channelFrom } from '$lib/format';

	let searchValue = $state('');

	function search() {
		const channel = channelFrom(searchValue);
		if (channel) goto(`/${channel}`);
		searchValue = '';
	}

	function logout() {
		pb.authStore.clear();
	}
</script>

<header class="flex items-center gap-4 bg-panel px-4 py-3 sm:gap-8 sm:px-8 sm:py-4">
	<a href="/" class="text-xl font-black tracking-tight lowercase"
		>streamwatch<span class="text-accent">.</span></a
	>
	<nav class="hidden items-center gap-6 text-sm font-medium sm:flex">
		<a
			href="/"
			aria-current={page.url.pathname === '/' ? 'page' : undefined}
			class="-mb-4 border-b-2 pb-4 pt-1 {page.url.pathname === '/'
				? 'border-accent'
				: 'border-transparent text-fg2 hover:text-fg'}">Home</a
		>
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
					class="flex h-8 w-8 items-center justify-center rounded-full bg-fg text-xs font-bold text-page"
					>{(auth.user?.email ?? '??').split('@')[0].slice(0, 2).toUpperCase()}</span
				>
				<span class="hidden text-sm sm:inline">{auth.user?.email?.split('@')[0]}</span>
			</summary>
			<div
				class="absolute right-0 z-10 mt-2 flex w-40 flex-col whitespace-nowrap rounded border border-line2 bg-panel px-3 py-2 text-sm shadow-lg"
			>
				<a href="/settings" class="py-1 hover:text-accent">Settings</a>
				<button onclick={logout} class="py-1 text-left hover:text-accent">Log out</button>
			</div>
		</details>
	{:else}
		<a href="/login" class="-my-3 shrink-0 py-3 text-sm font-semibold hover:text-accent">Log in</a>
	{/if}
</header>
