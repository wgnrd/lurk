import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	server: {
		proxy: {
			'/stream': 'http://localhost:8080',
			'/meta': 'http://localhost:8080',
			'/qualities': 'http://localhost:8080'
		}
	}
});
