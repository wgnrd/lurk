<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb, authError, type AuthField } from '$lib/pocketbase.svelte';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let error = $state('');
	let invalid = $state<AuthField>();
	let busy = $state(false);
	let emailInput: HTMLInputElement;
	let passwordInput: HTMLInputElement;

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
			// a retry after a created account would only report "already exists", so say what happened
			({ message: error, field: invalid } = created
				? { message: 'Your account was created, but signing in failed. Sign in to continue.' }
				: authError(e, "Couldn't create the account. Check your details and try again."));
			busy = false;
			await tick();
			(invalid === 'password' ? passwordInput : emailInput).focus();
		}
	}
</script>

<main class="flex min-h-dvh flex-col items-center gap-6 bg-page px-4 py-14 text-fg sm:py-24">
	<a href="/" class="text-xl font-black tracking-tight lowercase"
		>streamwatch<span class="text-accent">.</span></a
	>

	<div class="w-full max-w-sm rounded border border-line2 bg-panel">
		<h1 class="sr-only">Sign up</h1>
		<nav aria-label="Account" class="flex border-b border-line2 text-sm font-medium">
			<a href="/login" class="flex-1 px-4 py-3 text-center text-fg2 hover:text-fg">Sign in</a>
			<a
				href="/register"
				aria-current="page"
				class="-mb-px flex-1 border-b-2 border-accent px-4 py-3 text-center font-semibold text-fg"
				>Sign up</a
			>
		</nav>

		<form onsubmit={(e) => (e.preventDefault(), register())} class="flex flex-col gap-4 p-6">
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
					class="min-h-11 rounded border bg-field px-3 text-base outline-none sm:text-sm {invalid ===
					'email'
						? 'border-danger'
						: 'border-line2 focus:border-line'}"
				/>
			</label>
			<!-- not a wrapping <label>: it would fold the Show button (and hint) into the input's name -->
			<div class="flex flex-col gap-1.5">
				<label for="password" class="text-sm font-medium text-fg2">Password</label>
				<span
					class="flex min-h-11 rounded border bg-field {invalid === 'password'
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
						class="min-w-0 flex-1 bg-transparent px-3 text-base outline-none sm:text-sm"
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
				class="min-h-11 rounded bg-accent px-4 text-sm font-bold text-page hover:opacity-90 disabled:opacity-60"
			>
				{busy ? 'Creating account…' : 'Create account'}
			</button>

			<p class="border-t border-line2 pt-4 text-sm text-fg2">
				Already have an account?
				<a href="/login" class="ml-1 font-medium text-fg underline underline-offset-4 hover:text-accent"
					>Sign in</a
				>
			</p>
		</form>
	</div>
</main>
