import PocketBase, { ClientResponseError } from 'pocketbase';

export const pb = new PocketBase(import.meta.env.VITE_PB_URL);

class AuthState {
	isValid = $state(pb.authStore.isValid);
	user = $state(pb.authStore.record);
}

export const auth = new AuthState();

pb.authStore.onChange(() => {
	auth.isValid = pb.authStore.isValid;
	auth.user = pb.authStore.record;
});

/** Whether sign-up is open on this instance. Assumes open when it can't tell: PocketBase enforces it anyway. */
export async function getSignupOpen(): Promise<boolean> {
	try {
		const { items } = await pb.collection('instance_settings').getList(1, 1, { requestKey: null });
		return items[0]?.signup_open ?? true;
	} catch {
		return true;
	}
}

export type AuthField = 'email' | 'password';

// PocketBase's own messages ("Failed to create record.") hide the reason; name the problem and the fix instead.
// `rejected` is the text for a 400 with no field detail: wrong credentials on sign-in, unknown validation on sign-up.
export function authError(e: unknown, rejected: string): { message: string; field?: AuthField } {
	const status = e instanceof ClientResponseError ? e.status : 0;
	const data = e instanceof ClientResponseError ? e.response?.data ?? {} : {};
	if (data.email?.code === 'validation_not_unique')
		return { field: 'email', message: 'An account with this email already exists. Sign in instead.' };
	if (data.email) return { field: 'email', message: "That email address isn't valid. Check it for typos." };
	if (data.password?.code === 'validation_min_text_constraint')
		return { field: 'password', message: 'That password is too short. Use at least 8 characters.' };
	if (status === 400) return { message: rejected };
	if (status === 429) return { message: 'Too many attempts. Wait a minute, then try again.' };
	if (status === 0) return { message: "Can't reach the server. Check your connection and try again." };
	return { message: 'Something went wrong on the server. Try again in a moment.' };
}
