/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');

	const collection = new Collection({
		name: 'follows',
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
			{
				name: 'channel',
				type: 'text',
				required: true,
				min: 1,
				max: 64
			}
		],
		indexes: ['CREATE UNIQUE INDEX idx_follows_user_channel ON follows (user, channel)'],
		listRule: 'user = @request.auth.id',
		viewRule: 'user = @request.auth.id',
		createRule: "@request.auth.id != '' && user = @request.auth.id",
		updateRule: null,
		deleteRule: 'user = @request.auth.id'
	});

	return app.save(collection);
}, (app) => {
	return app.delete(app.findCollectionByNameOrId('follows'));
});
