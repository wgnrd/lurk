<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb, authError, getSignupOpen, type AuthField } from '$lib/pocketbase.svelte';
	import AuthLayout from '$lib/AuthLayout.svelte';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let error = $state('');
	let invalid = $state<AuthField>();
	let busy = $state(false);
	let signupOpen = $state(false);
	getSignupOpen().then((open) => (signupOpen = open));
	let emailInput: HTMLInputElement;
	let passwordInput: HTMLInputElement;

	// set via effect (not <svelte:head>) so leaving the page restores the default title
	$effect(() => {
		document.title = 'Sign in · streamwatch';
		return () => (document.title = 'streamwatch');
	});

	async function login() {
		if (busy) return;
		busy = true;
		error = '';
		invalid = undefined;
		try {
			await pb.collection('users').authWithPassword(email, password);
			goto('/'); // busy stays on until the page changes, so nothing can resubmit
		} catch (e) {
			({ message: error, field: invalid } = authError(
				e,
				'Wrong email or password. Check both and try again.'
			));
			busy = false;
			await tick();
			(invalid === 'email' ? emailInput : passwordInput).focus();
		}
	}
</script>

<AuthLayout greeting="Welcome back" blurb="Your follows, labels and settings are where you left them." heading="Sign in">
	<form onsubmit={(e) => (e.preventDefault(), login())} class="mt-8 flex flex-col gap-5">
		<label class="flex flex-col gap-1.5">
			<span class="text-sm font-medium text-fg2">Email</span>
			<input
				bind:this={emailInput}
				bind:value={email}
				type="email"
				autocomplete="email"
				placeholder="you@example.com"
				required
				aria-invalid={invalid === 'email'}
				aria-describedby={error ? 'auth-error' : undefined}
				class="min-h-12 rounded border bg-field px-3 text-base outline-none {invalid === 'email'
					? 'border-danger'
					: 'border-line2 focus:border-line'}"
			/>
		</label>
		<div class="flex flex-col gap-1.5">
			<label for="password" class="text-sm font-medium text-fg2">Password</label>
			<span
				class="flex min-h-12 rounded border bg-field {invalid === 'password'
					? 'border-danger'
					: 'border-line2 focus-within:border-line'}"
			>
				<input
					id="password"
					bind:this={passwordInput}
					bind:value={password}
					type={showPassword ? 'text' : 'password'}
					autocomplete="current-password"
					placeholder="••••••••••"
					required
					aria-invalid={invalid === 'password'}
					aria-describedby={error ? 'auth-error' : undefined}
					class="min-w-0 flex-1 bg-transparent px-3 text-base outline-none"
				/>
				<button
					type="button"
					onclick={() => (showPassword = !showPassword)}
					aria-label="Show password"
					aria-pressed={showPassword}
					class="min-w-11 rounded px-3 text-sm font-medium {showPassword
						? 'text-fg underline decoration-accent decoration-2 underline-offset-4'
						: 'text-fg2 hover:text-fg'}">Show</button
				>
			</span>
		</div>

		{#if error}
			<p id="auth-error" role="alert" class="rounded border border-danger px-3 py-2.5 text-sm text-fg">
				{error}
			</p>
		{/if}

		<button
			type="submit"
			disabled={busy}
			class="min-h-12 rounded bg-accent px-4 text-base font-bold text-page hover:opacity-90 disabled:opacity-60"
		>
			{busy ? 'Signing in…' : 'Sign in'}
		</button>
	</form>
	{#snippet footer()}
		{#if signupOpen}
			No account yet?
			<a href="/register" class="ml-1 font-medium text-fg underline underline-offset-4 hover:text-accent">Sign up</a>
		{/if}
	{/snippet}
</AuthLayout>
