/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	theme: {
		extend: {
			// side-by-side layouts only when the viewport is wide and landscape enough
			screens: {
				wide: { raw: '(min-width: 768px) and (min-aspect-ratio: 4/3)' }
			},
			colors: {
				twitch: '#9146FF',
				page: 'var(--page)',
				panel: 'var(--panel)',
				field: 'var(--field)',
				skel: 'var(--skel)',
				skel2: 'var(--skel2)',
				fg: 'var(--fg)',
				fg2: 'var(--fg2)',
				fg3: 'var(--fg3)',
				line: 'var(--line)',
				line2: 'var(--line2)',
				accent: 'var(--accent)',
				danger: 'var(--danger)'
			}
		}
	},
	plugins: []
};
