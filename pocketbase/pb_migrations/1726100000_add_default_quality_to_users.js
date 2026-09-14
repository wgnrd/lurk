/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'select',
			name: 'default_quality',
			required: false,
			maxSelect: 1,
			values: ['best', '1080p60', '1080p', '720p60', '720p', '480p', '360p', 'worst']
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('default_quality');
	return app.save(users);
});
