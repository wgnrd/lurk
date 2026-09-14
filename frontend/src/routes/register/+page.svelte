<script lang="ts">
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pocketbase.svelte';

	let email = $state('');
	let password = $state('');
	let error = $state('');

	async function register() {
		error = '';
		try {
			await pb.collection('users').create({ email, password, passwordConfirm: password });
			await pb.collection('users').authWithPassword(email, password);
			goto('/');
		} catch (e) {
			error = e instanceof Error ? e.message : 'Registration failed';
		}
	}
</script>

<div class="flex min-h-screen flex-col items-center gap-4 px-4 py-16">
	<h1 class="text-2xl font-bold text-twitch">Register</h1>
	<form onsubmit={(e) => (e.preventDefault(), register())} class="flex w-full max-w-sm flex-col gap-2">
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
			minlength="8"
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
			Register
		</button>
	</form>
	<a href="/login" class="text-sm text-neutral-400 hover:text-twitch">Already have an account?</a>
</div>
