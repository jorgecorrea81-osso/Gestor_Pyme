import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_CLERK_PUBLISHABLE_KEY: { public: true },
	CLERK_SECRET_KEY: {},
	DATABASE_URL: {},
	RESEND_API_KEY: {},
	FROM_EMAIL: {},
	SUPABASE_URL: {},
	SUPABASE_SERVICE_ROLE_KEY: {}
});