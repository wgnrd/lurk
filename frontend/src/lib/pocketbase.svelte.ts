import PocketBase from 'pocketbase';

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
