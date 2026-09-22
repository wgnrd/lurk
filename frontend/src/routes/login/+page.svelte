<script lang="ts">
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pocketbase.svelte';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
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

<div class="flex min-h-screen flex-col items-center gap-6 bg-page px-4 py-16 text-fg">
	<a href="/" class="text-xl font-black tracking-tight lowercase"
		>streamwatch<span class="text-accent">.</span></a
	>

	<div class="w-full max-w-sm border-2 border-line bg-panel shadow-lg">
		<div class="flex border-b-2 border-line text-sm font-black">
			<span class="flex-1 bg-fg px-4 py-3 text-center text-page">Sign in</span>
			<a href="/register" class="flex-1 px-4 py-3 text-center text-fg2 hover:text-fg"
				>Sign up</a
			>
		</div>

		<form
			onsubmit={(e) => (e.preventDefault(), login())}
			class="flex flex-col gap-4 px-6 py-6"
		>
			<label class="flex flex-col gap-1.5">
				<span class="text-xs font-bold uppercase tracking-wide text-fg2">Email</span>
				<input
					bind:value={email}
					type="email"
					placeholder="you@example.com"
					required
					class="border border-line2 bg-field px-3 py-2.5 text-sm outline-none focus:border-line"
				/>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class="text-xs font-bold uppercase tracking-wide text-fg2">Password</span>
				<span class="flex items-center border border-line2 bg-field pr-3">
					<input
						bind:value={password}
						type={showPassword ? 'text' : 'password'}
						placeholder="••••••••••"
						required
						class="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="text-xs font-semibold text-fg2 hover:text-fg"
						>{showPassword ? 'Hide' : 'Show'}</button
					>
				</span>
			</label>

			{#if error}
				<p class="text-sm text-danger">{error}</p>
			{/if}

			<button
				type="submit"
				class="bg-accent px-4 py-3 text-sm font-black text-page hover:opacity-90"
			>
				Sign in
			</button>

			<div class="flex items-center gap-3 border-t border-line2 pt-4 text-sm">
				<span class="text-fg2">No account yet?</span>
				<a href="/register" class="font-semibold text-accent hover:opacity-80">Sign up</a>
			</div>
		</form>
	</div>
</div>
