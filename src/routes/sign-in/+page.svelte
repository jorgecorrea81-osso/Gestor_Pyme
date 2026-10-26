<script>
import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$env/static/public';
	import { SignIn } from 'svelte-clerk';

	const publishableKey = PUBLIC_CLERK_PUBLISHABLE_KEY;
</script>

<svelte:head>
	<title>Iniciar sesión · GestorPyme</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
	<div class="w-full max-w-md">
		<div class="mb-6 text-center">
			<p class="text-sm font-medium tracking-wide text-indigo-600">GestorPyme</p>
			<h1 class="mt-1 text-2xl font-semibold text-slate-900">Inicia sesión</h1>
			<p class="mt-2 text-sm text-slate-600">Usa tu cuenta de Google para entrar al despacho.</p>
		</div>
		{#if publishableKey}
			<SignIn forceRedirectUrl="/dashboard" fallbackRedirectUrl="/dashboard" withSignUp />
		{:else}
			<p class="rounded-lg bg-white p-4 text-sm text-slate-600 shadow-sm">
				Agrega <code>PUBLIC_CLERK_PUBLISHABLE_KEY</code> y <code>CLERK_SECRET_KEY</code> en
				<code>.env</code>. En el dashboard de Clerk activa Google como método de inicio de sesión.
			</p>
		{/if}
	</div>
</div>
