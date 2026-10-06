/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'bool',
			name: 'chat_collapsed',
			required: false
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('chat_collapsed');
	return app.save(users);
});
