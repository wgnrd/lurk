// Runs against the real PocketBase started by test/pocketbase.ts.
import { beforeEach, describe, expect, it } from 'vitest';
import { pb } from '$lib/pocketbase.svelte';
import { nextColor } from '$lib/format';
import {
	createLabel,
	deleteLabel,
	findFollow,
	follow,
	listFollows,
	listLabels,
	setFollowLabels,
	unfollow,
	updateLabel
} from './follows';

/** Signs up a fresh user and signs in as them. */
async function signUp() {
	const email = `${crypto.randomUUID()}@test.local`;
	const password = 'password123';
	await pb.collection('users').create({ email, password, passwordConfirm: password });
	await pb.collection('users').authWithPassword(email, password);
}

beforeEach(signUp);

describe('follows', () => {
	it('follows, finds and unfollows a channel', async () => {
		expect(await findFollow('somechannel')).toBeNull();

		const id = await follow('somechannel');
		expect(await findFollow('somechannel')).toEqual({ id, labels: [] });
		expect(await listFollows()).toEqual([{ id, channel: 'somechannel', labels: [] }]);

		await unfollow(id);
		expect(await findFollow('somechannel')).toBeNull();
		expect(await listFollows()).toEqual([]);
	});

	it('lists a follow with its labels', async () => {
		const id = await follow('somechannel');
		const { label } = await createLabel('Speedrun', []);
		await setFollowLabels(id, [label.id]);

		expect(await findFollow('somechannel')).toEqual({ id, labels: [label.id] });
		const [listed] = await listFollows();
		expect(listed.labels).toMatchObject([{ id: label.id, name: 'Speedrun', color: label.color }]);
	});

	it('treats quotes in a channel name as text, not filter syntax', async () => {
		await follow('somechannel');
		expect(await findFollow('x" || channel != "')).toBeNull();
	});
});

describe('labels', () => {
	it('creates labels in the next unused colour and keeps them A–Z', async () => {
		const first = await createLabel('Zelda', []);
		expect(first.label.color).toBe(nextColor([]));

		const second = await createLabel('Art', first.labels);
		expect(second.label.color).toBe(nextColor(first.labels));
		expect(second.labels.map((l) => l.name)).toEqual(['Art', 'Zelda']);
		expect((await listLabels()).map((l) => l.name)).toEqual(['Art', 'Zelda']);
	});

	it('renames, recolours and deletes a label', async () => {
		const { label } = await createLabel('Art', []);
		await updateLabel(label.id, { name: 'Drawing', color: '#000000' });
		expect(await listLabels()).toMatchObject([{ id: label.id, name: 'Drawing', color: '#000000' }]);

		await deleteLabel(label.id);
		expect(await listLabels()).toEqual([]);
	});
});

describe('access rules', () => {
	it("keeps one user's follows and labels away from another", async () => {
		const followId = await follow('somechannel');
		const { label } = await createLabel('Mine', []);

		await signUp();
		expect(await listFollows()).toEqual([]);
		expect(await listLabels()).toEqual([]);
		expect(await findFollow('somechannel')).toBeNull();
		await expect(updateLabel(label.id, { name: 'Taken' })).rejects.toThrow();
		await expect(unfollow(followId)).rejects.toThrow();
	});

	it('refuses everything when signed out', async () => {
		pb.authStore.clear();
		await expect(follow('somechannel')).rejects.toThrow('Not signed in');
		await expect(listFollows()).rejects.toThrow('Not signed in');
		await expect(createLabel('Art', [])).rejects.toThrow('Not signed in');
	});
});
