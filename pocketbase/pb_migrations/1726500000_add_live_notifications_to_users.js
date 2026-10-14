/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'bool',
			name: 'live_notifications',
			required: false
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('live_notifications');
	return app.save(users);
});
