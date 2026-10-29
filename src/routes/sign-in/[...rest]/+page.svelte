<script>
	import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
	import { SignIn } from 'svelte-clerk';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/ui/card/index.js';

	const publishableKey = PUBLIC_CLERK_PUBLISHABLE_KEY;
</script>

<svelte:head>
	<title>Iniciar sesión · Despacho</title>
</svelte:head>

<div class="auth">
	<Card class="w-full max-w-md bg-card text-card-foreground shadow-none">
		<CardHeader class="items-center justify-items-center text-center">
			<div
				class="mb-3 flex size-[72px] shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-dark)]"
			>
				<img src="/oso-blanco.png" alt="" width="44" height="44" class="size-11 object-contain" />
			</div>
			<p class="auth-kicker">Despacho</p>
			<CardTitle><h1 class="m-0 text-2xl font-medium">Inicia sesión</h1></CardTitle>
			<CardDescription class="text-base">Usa tu cuenta de Google para entrar al despacho.</CardDescription>
		</CardHeader>
		<CardContent>
		{#if publishableKey}
			<SignIn
				forceRedirectUrl="/dashboard"
				fallbackRedirectUrl="/dashboard"
				withSignUp
				appearance={{
					variables: {
						colorPrimary: 'var(--accent)',
						colorText: 'var(--text)',
						colorTextSecondary: 'var(--muted)',
						colorBackground: 'var(--surface)',
						colorInputBackground: 'var(--surface)',
						colorInputText: 'var(--text)',
						borderRadius: 'var(--radius)',
						fontFamily: 'var(--font)',
						fontSize: 'var(--body)'
					},
					elements: {
						card: {
							boxShadow: 'none',
							border: '0',
							background: 'transparent'
						},
						headerTitle: { color: 'var(--color-ink)' },
						headerSubtitle: { color: 'var(--color-muted)' },
						socialButtonsBlockButton: { borderColor: 'var(--color-accent)' },
						formButtonPrimary: {
							backgroundColor: 'var(--color-accent)',
							color: '#ffffff'
						}
					}
				}}
			/>
		{:else}
			<p class="notice">
				Agrega <code>PUBLIC_CLERK_PUBLISHABLE_KEY</code> y <code>CLERK_SECRET_KEY</code> en
				<code>.env</code>. En el dashboard de Clerk activa Google como método de inicio de sesión.
			</p>
		{/if}
		</CardContent>
	</Card>
</div>
