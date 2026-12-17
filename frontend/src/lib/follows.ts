import { pb, auth } from '$lib/pocketbase.svelte';
import { nextColor } from '$lib/format';

// Follows and labels of the signed-in user, stored in PocketBase. Every function throws when
// PocketBase refuses or can't be reached; callers decide what to show and what to roll back.
// The access rules in pocketbase/pb_migrations make sure nobody sees another user's records.

export type Label = { id: string; name: string; color: string };
export type Follow = { id: string; channel: string; labels: Label[] };

function userId(): string {
	if (!auth.user) throw new Error('Not signed in');
	return auth.user.id;
}

/** All followed channels, with their labels. */
export async function listFollows(): Promise<Follow[]> {
	const records = await pb.collection('follows').getFullList({
		filter: pb.filter('user = {:user}', { user: userId() }),
		expand: 'labels'
	});
	return records.map((r) => ({ id: r.id, channel: r.channel, labels: r.expand?.labels ?? [] }));
}

/** The follow of `channel` with its label ids, or null when not followed. */
export async function findFollow(channel: string): Promise<{ id: string; labels: string[] } | null> {
	try {
		const r = await pb
			.collection('follows')
			.getFirstListItem(pb.filter('user = {:user} && channel = {:channel}', { user: userId(), channel }));
		return { id: r.id, labels: r.labels ?? [] };
	} catch (e) {
		if ((e as { status?: number }).status === 404) return null;
		throw e;
	}
}

/** Follows `channel`; returns the new follow's id. */
export async function follow(channel: string): Promise<string> {
	const r = await pb.collection('follows').create({ user: userId(), channel });
	return r.id;
}

export async function unfollow(followId: string): Promise<void> {
	await pb.collection('follows').delete(followId);
}

/** Replaces the labels on a follow. */
export async function setFollowLabels(followId: string, labelIds: string[]): Promise<void> {
	await pb.collection('follows').update(followId, { labels: labelIds });
}

/** All labels, A–Z. */
export async function listLabels(): Promise<Label[]> {
	return pb.collection('labels').getFullList<Label>({ sort: 'name' });
}

/** Creates a label in the next unused colour; returns `labels` with it added, A–Z. */
export async function createLabel(name: string, labels: Label[]): Promise<{ label: Label; labels: Label[] }> {
	const label = await pb
		.collection('labels')
		.create<Label>({ user: userId(), name, color: nextColor(labels) });
	return { label, labels: [...labels, label].sort((a, b) => a.name.localeCompare(b.name)) };
}

export async function updateLabel(id: string, change: Partial<Pick<Label, 'name' | 'color'>>): Promise<void> {
	await pb.collection('labels').update(id, change);
}

export async function deleteLabel(id: string): Promise<void> {
	await pb.collection('labels').delete(id);
}
