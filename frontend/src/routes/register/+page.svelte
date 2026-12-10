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
	let signupOpen = $state(true);
	getSignupOpen().then((open) => (signupOpen = open));
	// $state: the inputs only exist while sign-up is open
	let emailInput = $state<HTMLInputElement>();
	let passwordInput = $state<HTMLInputElement>();

	// set via effect (not <svelte:head>) so leaving the page restores the default title
	$effect(() => {
		document.title = 'Sign up · streamwatch';
		return () => (document.title = 'streamwatch');
	});

	async function register() {
		if (busy) return;
		busy = true;
		error = '';
		invalid = undefined;
		let created = false;
		try {
			await pb.collection('users').create({ email, password, passwordConfirm: password });
			created = true;
			await pb.collection('users').authWithPassword(email, password);
			goto('/'); // busy stays on until the page changes, so nothing can resubmit
		} catch (e) {
			// sign-up may have closed since the page loaded; then show that instead of an error
			if (!created && !(signupOpen = await getSignupOpen())) {
				busy = false;
				return;
			}
			// a retry after a created account would only report "already exists", so say what happened
			({ message: error, field: invalid } = created
				? { message: 'Your account was created, but signing in failed. Sign in to continue.' }
				: authError(e, "Couldn't create the account. Check your details and try again."));
			busy = false;
			await tick();
			(invalid === 'password' ? passwordInput : emailInput)?.focus();
		}
	}
</script>

<AuthLayout greeting="Make it yours" blurb="Follow channels, sort them with labels and get notified when they go live. Kept on your own box." heading="Sign up">
	{#if !signupOpen}
		<p role="status" class="mt-8 rounded border border-line2 px-3 py-2.5 text-sm text-fg">
			Registration is closed. Ask the owner of this instance to open sign-up or add an account for you.
		</p>
	{:else}
	<form onsubmit={(e) => (e.preventDefault(), register())} class="mt-8 flex flex-col gap-5">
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
				class="min-h-12 rounded border bg-field px-3 text-base outline-none {invalid ===
				'email'
					? 'border-danger'
					: 'border-line2 focus:border-line'}"
			/>
		</label>
		<!-- not a wrapping <label>: it would fold the Show button (and hint) into the input's name -->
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
					autocomplete="new-password"
					placeholder="••••••••••"
					minlength="8"
					required
					aria-invalid={invalid === 'password'}
					aria-describedby={error ? 'password-hint auth-error' : 'password-hint'}
					class="min-w-0 flex-1 bg-transparent px-3 text-base outline-none"
				/>
				<!-- constant name + aria-pressed; the visible label stays "Show" so it matches the name -->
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
			<span id="password-hint" class="text-xs text-fg2">At least 8 characters.</span>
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
			{busy ? 'Creating account…' : 'Create account'}
		</button>
	</form>
	{/if}
	{#snippet footer()}
		Already have an account?
		<a href="/login" class="ml-1 font-medium text-fg underline underline-offset-4 hover:text-accent">Sign in</a>
	{/snippet}
</AuthLayout>
