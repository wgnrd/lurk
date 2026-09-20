<script lang="ts">
	import { pb, auth } from '$lib/pocketbase.svelte';

	function logout() {
		pb.authStore.clear();
	}
</script>

{#if auth.isValid}
	<details class="relative shrink-0">
		<summary
			class="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded bg-neutral-800 text-sm font-semibold uppercase text-neutral-300 hover:bg-neutral-700"
		>
			{auth.user?.email?.[0] ?? '?'}
		</summary>
		<div
			class="absolute right-0 z-10 mt-1 flex flex-col whitespace-nowrap rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm"
		>
			<div class="mb-1 text-neutral-400">{auth.user?.email}</div>
			<a href="/settings" class="py-0.5 hover:text-twitch">Settings</a>
			<button onclick={logout} class="py-0.5 text-left hover:text-twitch">Log out</button>
		</div>
	</details>
{:else}
	<a
		href="/login"
		title="Log in"
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
	>
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
			<circle cx="12" cy="8" r="4" />
			<path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
		</svg>
	</a>
{/if}
