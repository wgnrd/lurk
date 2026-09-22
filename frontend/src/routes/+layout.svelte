<script lang="ts">
	import '../app.css';
	import { auth } from '$lib/pocketbase.svelte';
	let { children } = $props();

	$effect(() => {
		const t = auth.user?.theme;
		if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
		else delete document.documentElement.dataset.theme;
	});
</script>

{@render children()}
