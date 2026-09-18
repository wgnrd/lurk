<script lang="ts">
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pocketbase.svelte';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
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

<div class="flex min-h-screen flex-col items-center gap-6 bg-neutral-50 px-4 py-16 text-neutral-900">
	<a href="/" class="text-xl font-black tracking-tight lowercase"
		>streamwatch<span class="text-red-600">.</span></a
	>

	<div class="w-full max-w-sm border-2 border-neutral-900 bg-white shadow-lg">
		<div class="flex border-b-2 border-neutral-900 text-sm font-black">
			<a href="/login" class="flex-1 px-4 py-3 text-center text-neutral-500 hover:text-neutral-900"
				>Sign in</a
			>
			<span class="flex-1 bg-neutral-900 px-4 py-3 text-center text-white">Sign up</span>
		</div>

		<form
			onsubmit={(e) => (e.preventDefault(), register())}
			class="flex flex-col gap-4 px-6 py-6"
		>
			<label class="flex flex-col gap-1.5">
				<span class="text-xs font-bold uppercase tracking-wide text-neutral-500">Email</span>
				<input
					bind:value={email}
					type="email"
					placeholder="you@example.com"
					required
					class="border border-neutral-300 bg-neutral-100 px-3 py-2.5 text-sm outline-none focus:border-neutral-900"
				/>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class="text-xs font-bold uppercase tracking-wide text-neutral-500">Password</span>
				<span class="flex items-center border border-neutral-300 bg-neutral-100 pr-3">
					<input
						bind:value={password}
						type={showPassword ? 'text' : 'password'}
						placeholder="••••••••••"
						minlength="8"
						required
						class="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
						>{showPassword ? 'Hide' : 'Show'}</button
					>
				</span>
				<span class="text-xs text-neutral-500">At least 8 characters.</span>
			</label>

			{#if error}
				<p class="text-sm text-red-600">{error}</p>
			{/if}

			<button
				type="submit"
				class="bg-red-600 px-4 py-3 text-sm font-black text-white hover:opacity-90"
			>
				Create account
			</button>

			<div class="flex items-center gap-3 border-t border-neutral-200 pt-4 text-sm">
				<span class="text-neutral-500">Already have an account?</span>
				<a href="/login" class="font-semibold text-red-600 hover:opacity-80">Sign in</a>
			</div>
		</form>
	</div>
</div>
