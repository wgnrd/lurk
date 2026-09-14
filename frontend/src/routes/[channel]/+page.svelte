<script lang="ts">
	import { page } from '$app/state';
	import Chat from '$lib/Chat.svelte';
	import Player from '$lib/Player.svelte';
	import StreamInfo from '$lib/StreamInfo.svelte';

	let channel = $derived(page.params.channel.toLowerCase());
</script>

{#key channel}
	<div class="flex h-screen flex-col">
		<StreamInfo {channel} />
		<div class="flex min-h-0 flex-1 flex-col md:flex-row">
			<div class="min-h-[40vh] flex-1 md:min-h-0">
				<Player {channel} />
			</div>
			<div class="h-[40vh] w-full md:h-auto md:w-80">
				<Chat {channel} />
			</div>
		</div>
	</div>
{/key}
