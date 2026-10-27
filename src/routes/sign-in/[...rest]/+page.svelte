<script>
import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
	import { SignIn } from 'svelte-clerk';

	const publishableKey = PUBLIC_CLERK_PUBLISHABLE_KEY;
</script>

<svelte:head>
	<title>Iniciar sesión · GestorPyme</title>
</svelte:head>

<div class="auth">
	<div class="auth-panel">
		<div class="auth-copy">
			<p class="auth-kicker">GestorPyme</p>
			<h1 class="page-title">Inicia sesión</h1>
			<p class="page-lead">Usa tu cuenta de Google para entrar al despacho.</p>
		</div>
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
	</div>
</div>
