/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	users.fields.add(
		new Field({
			type: 'bool',
			name: 'third_party_emotes',
			required: false
		})
	);

	return app.save(users);
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('third_party_emotes');
	return app.save(users);
});
