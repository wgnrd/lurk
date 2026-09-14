<script lang="ts">
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pocketbase.svelte';

	let email = $state('');
	let password = $state('');
	let error = $state('');

	async function login() {
		error = '';
		try {
			await pb.collection('users').authWithPassword(email, password);
			goto('/');
		} catch (e) {
			error = e instanceof Error ? e.message : 'Login failed';
		}
	}
</script>

<div class="flex min-h-screen flex-col items-center gap-4 px-4 py-16">
	<h1 class="text-2xl font-bold text-twitch">Log in</h1>
	<form onsubmit={(e) => (e.preventDefault(), login())} class="flex w-full max-w-sm flex-col gap-2">
		<input
			bind:value={email}
			type="email"
			placeholder="email"
			required
			class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 outline-none focus:border-twitch"
		/>
		<input
			bind:value={password}
			type="password"
			placeholder="password"
			required
			class="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 outline-none focus:border-twitch"
		/>
		{#if error}
			<p class="text-sm text-red-500">{error}</p>
		{/if}
		<button
			type="submit"
			class="rounded bg-twitch px-4 py-2 font-semibold text-white hover:opacity-90"
		>
			Log in
		</button>
	</form>
	<a href="/register" class="text-sm text-neutral-400 hover:text-twitch">Need an account?</a>
</div>
