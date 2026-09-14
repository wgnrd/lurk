<script lang="ts">
	import '../app.css';
	import { pb, auth } from '$lib/pocketbase.svelte';

	let { children } = $props();

	function logout() {
		pb.authStore.clear();
	}
</script>

<div class="flex justify-end px-3 py-2 text-sm">
	{#if auth.isValid}
		<div class="flex items-center gap-2 text-neutral-400">
			<span>{auth.user?.email}</span>
			<button onclick={logout} class="hover:text-twitch">Log out</button>
		</div>
	{:else}
		<div class="flex items-center gap-2 text-neutral-400">
			<a href="/login" class="hover:text-twitch">Log in</a>
			<a href="/register" class="hover:text-twitch">Register</a>
		</div>
	{/if}
</div>

{@render children()}
