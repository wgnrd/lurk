/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	const labels = new Collection({
		name: 'labels',
		type: 'base',
		fields: [
			{
				name: 'user',
				type: 'relation',
				required: true,
				collectionId: users.id,
				cascadeDelete: true,
				maxSelect: 1
			},
			{ name: 'name', type: 'text', required: true, min: 1, max: 32 },
			{ name: 'color', type: 'text', required: true, pattern: '^#[0-9a-fA-F]{6}$' }
		],
		listRule: 'user = @request.auth.id',
		viewRule: 'user = @request.auth.id',
		createRule: "@request.auth.id != '' && user = @request.auth.id",
		updateRule: 'user = @request.auth.id && @request.body.user:isset = false',
		deleteRule: 'user = @request.auth.id'
	});
	app.save(labels);

	const follows = app.findCollectionByNameOrId('follows');
	follows.fields.add(
		new Field({
			type: 'relation',
			name: 'labels',
			required: false,
			collectionId: labels.id,
			cascadeDelete: false,
			maxSelect: 999
		})
	);
	// only the labels field may change; channel/user stay fixed
	follows.updateRule =
		'user = @request.auth.id && @request.body.user:isset = false && @request.body.channel:isset = false';
	return app.save(follows);
}, (app) => {
	const follows = app.findCollectionByNameOrId('follows');
	follows.fields.removeByName('labels');
	follows.updateRule = null;
	app.save(follows);
	return app.delete(app.findCollectionByNameOrId('labels'));
});
