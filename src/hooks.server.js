import { sequence } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { withClerkHandler } from 'svelte-clerk/server';

const clerkHandle = withClerkHandler();

/**
 * Clerk autentica la petición. Si las llaves aún no están en .env,
 * la ruta sigue disponible y se trata como sesión anónima.
 * @type {import('@sveltejs/kit').Handle}
 */
const authenticate = async ({ event, resolve }) => {
	try {
		return await clerkHandle({ event, resolve });
	} catch (error) {
		console.error('[clerk] No se pudo validar la sesión:', error);
		event.locals.auth = () => ({ userId: null });
		return resolve(event);
	}
};

/** @param {string} pathname */
function isPublicPath(pathname) {
	if (pathname === '/sign-in' || pathname.startsWith('/sign-in/')) return true;
	if (pathname.startsWith('/_app')) return true;
	if (pathname.startsWith('/.well-known')) return true;
	if (pathname === '/favicon.ico' || pathname === '/robots.txt') return true;
	return false;
}

/**
 * Copia locals.userId desde Clerk y manda al login las rutas privadas.
 * @type {import('@sveltejs/kit').Handle}
 */
const protectRoutes = async ({ event, resolve }) => {
	const auth = typeof event.locals.auth === 'function' ? event.locals.auth() : null;
	event.locals.userId = auth?.userId ?? null;

	if (!event.locals.userId && !isPublicPath(event.url.pathname)) {
		redirect(307, '/sign-in');
	}

	return resolve(event);
};

export const handle = sequence(authenticate, protectRoutes);
