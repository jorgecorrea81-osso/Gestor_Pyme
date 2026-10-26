import { redirect } from '@sveltejs/kit';
import { buildClerkProps, clerkClient } from 'svelte-clerk/server';

/** @param {string} pathname */
function isSignIn(pathname) {
	return pathname === '/sign-in' || pathname.startsWith('/sign-in/');
}

/** @type {import('./$types').LayoutServerLoad} */
export async function load({ locals, url }) {
	if (!locals.userId && !isSignIn(url.pathname)) {
		redirect(307, '/sign-in');
	}

	/** @type {Record<string, unknown> | null} */
	let user = null;

	if (locals.userId) {
		const clerkUser = await clerkClient.users.getUser(locals.userId);
		user = JSON.parse(JSON.stringify(clerkUser));
	}

	const auth =
		typeof locals.auth === 'function' ? locals.auth() : { userId: locals.userId ?? null };

	let clerkProps = {};
	try {
		clerkProps = buildClerkProps(auth);
	} catch (error) {
		console.error('[clerk] No se pudo preparar el estado inicial:', error);
	}

	return {
		user,
		...clerkProps
	};
}
