/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
	const settings = new Collection({
		name: 'instance_settings',
		type: 'base',
		fields: [{ name: 'signup_open', type: 'bool', required: false }],
		// public read so /register can say sign-up is closed before anyone logs in
		listRule: '',
		viewRule: '',
		createRule: null,
		updateRule: '@request.auth.role = "admin"',
		deleteRule: null
	});
	app.save(settings);
	const record = new Record(settings);
	record.set('signup_open', true);
	app.save(record);

	const users = app.findCollectionByNameOrId('users');
	users.fields.add(
		new Field({ type: 'select', name: 'role', values: ['user', 'admin'], maxSelect: 1, required: false })
	);
	// the role is set by pb_hooks/users.pb.js, never by the client
	users.createRule =
		'@request.body.role:isset = false && @collection.instance_settings.signup_open = true';
	users.listRule = 'id = @request.auth.id || @request.auth.role = "admin"';
	users.viewRule = 'id = @request.auth.id || @request.auth.role = "admin"';
	users.updateRule =
		'(id = @request.auth.id && @request.body.role:isset = false) || @request.auth.role = "admin"';
	app.save(users);

	// existing instances: the oldest account becomes the admin
	const oldest = app.findRecordsByFilter('users', '', 'created', 1, 0);
	if (oldest.length) {
		oldest[0].set('role', 'admin');
		app.save(oldest[0]);
	}
}, (app) => {
	const users = app.findCollectionByNameOrId('users');
	users.fields.removeByName('role');
	users.createRule = '';
	users.listRule = 'id = @request.auth.id';
	users.viewRule = 'id = @request.auth.id';
	users.updateRule = 'id = @request.auth.id';
	app.save(users);
	return app.delete(app.findCollectionByNameOrId('instance_settings'));
});
