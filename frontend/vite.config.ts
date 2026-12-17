import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { PORT } from './test/pocketbase';

export default defineConfig({
	plugins: [sveltekit()],
	server: {
		proxy: {
			'/stream': 'http://localhost:8080',
			'/meta': 'http://localhost:8080',
			'/qualities': 'http://localhost:8080'
		}
	},
	test: {
		globalSetup: './test/pocketbase.ts',
		env: { VITE_PB_URL: `http://127.0.0.1:${PORT}` }
	}
});
