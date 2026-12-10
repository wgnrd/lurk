/// <reference path="../pb_data/types.d.ts" />
// PocketBase runs each handler in isolation: handlers can't share top-level functions or variables.

// The first account on a fresh instance becomes admin, every later one a user.
// Superusers (PocketBase dashboard) may set the role themselves.
onRecordCreateRequest((e) => {
	if (!e.hasSuperuserAuth()) e.record.set('role', $app.countRecords('users') === 0 ? 'admin' : 'user');
	e.next();
}, 'users');

// An instance always keeps at least one admin: the last one can't be demoted or deleted.
onRecordUpdateRequest((e) => {
	if (
		e.record.original().getString('role') === 'admin' &&
		e.record.getString('role') !== 'admin' &&
		$app.countRecords('users', $dbx.hashExp({ role: 'admin' })) <= 1
	) {
		throw new BadRequestError("The last admin can't be demoted.");
	}
	e.next();
}, 'users');

onRecordDeleteRequest((e) => {
	if (
		e.record.getString('role') === 'admin' &&
		$app.countRecords('users', $dbx.hashExp({ role: 'admin' })) <= 1
	) {
		throw new BadRequestError("The last admin can't be deleted.");
	}
	e.next();
}, 'users');

// admins list other users by email; PocketBase hides emails from everyone but the owner by default
onRecordEnrich((e) => {
	if (e.requestInfo.auth?.getString('role') === 'admin') e.record.ignoreEmailVisibility(true);
	e.next();
}, 'users');
