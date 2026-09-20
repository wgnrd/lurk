/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'select',
			name: 'theme',
			required: false,
			maxSelect: 1,
			values: ['auto', 'light', 'dark']
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('theme');
	return app.save(users);
});
