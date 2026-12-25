import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig(async () => ({
	plugins: [await sveltekit()],
	optimizeDeps: {
		include: ['xlsx']
	},
	build: {
		sourcemap: false
	}
}));
