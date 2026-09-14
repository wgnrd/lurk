/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'select',
			name: 'default_quality',
			required: false,
			maxSelect: 1,
			values: [
				'best',
				'1080p60',
				'1080p30',
				'720p60',
				'720p30',
				'480p30',
				'360p30',
				'audio_only',
				'worst'
			]
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('default_quality');
	return app.save(users);
});
