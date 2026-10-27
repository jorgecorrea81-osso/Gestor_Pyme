<script>
    import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { ClerkProvider, SignOutButton } from 'svelte-clerk';
	import { Button } from '#lib/components/ui/button/index.js';

	let { children, data } = $props();

	const links = [
		{ href: '/dashboard', label: 'Dashboard' },
		{ href: '/clientes', label: 'Clientes' },
		{ href: '/cotizaciones', label: 'Cotizaciones' },
		{ href: '/cobranza', label: 'Cobranza' }
	];

	const isSignIn = $derived(
		page.url.pathname === '/sign-in' || page.url.pathname.startsWith('/sign-in/')
	);

	const nombre = $derived(
		data.user?.fullName ||
			[data.user?.firstName, data.user?.lastName].filter(Boolean).join(' ') ||
			'Usuario'
	);

	const publishableKey = PUBLIC_CLERK_PUBLISHABLE_KEY;
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Nunito:wght@600;700&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

{#snippet navIcon(label)}
	<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
		{#if label === 'Dashboard'}
			<path stroke-linecap="round" stroke-linejoin="round" d="M4 10.5 12 4l8 6.5" />
			<path stroke-linecap="round" stroke-linejoin="round" d="M6 9.8V20h12V9.8" />
		{:else if label === 'Clientes'}
			<circle cx="9" cy="8" r="2.25" />
			<path stroke-linecap="round" d="M4.5 18.5c.6-2.4 2.4-3.5 4.5-3.5s3.9 1.1 4.5 3.5" />
			<circle cx="16" cy="9" r="1.75" />
			<path stroke-linecap="round" d="M14.2 18.5c.3-1.6 1.3-2.6 2.8-2.9" />
		{:else if label === 'Cotizaciones'}
			<path stroke-linecap="round" stroke-linejoin="round" d="M7 4.5h7.5L19 9v10.5H7z" />
			<path stroke-linecap="round" d="M14.5 4.5V9H19M9.5 13h5M9.5 16.5h3.5" />
		{:else}
			<rect x="4" y="6" width="16" height="12" rx="1.5" />
			<path stroke-linecap="round" d="M4 10h16M8 14.5h3" />
		{/if}
	</svg>
{/snippet}

{#snippet app()}
	{#if isSignIn}
		{@render children()}
	{:else}
		<div class="shell">
			<aside class="sidebar">
				<div class="brand">
					<p class="brand-kicker">
						<img class="brand-mark" src="/oso-blanco.png" alt="" width="20" height="20" />
						Despacho
					</p>
					<p class="brand-name">GestorPyme</p>
				</div>
				<nav class="nav">
					{#each links as link (link.href)}
						<a
							href={link.href}
							class="nav-link"
							class:is-active={page.url.pathname === link.href ||
								page.url.pathname.startsWith(link.href + '/')}
						>
							{@render navIcon(link.label)}
							{link.label}
						</a>
					{/each}
				</nav>
			</aside>

			<div class="workspace">
				<header class="topbar">
					<p class="topbar-note">Clientes, cotizaciones y cobranza</p>
					<div class="topbar-user">
						{#if data.user}
							<img src={data.user.imageUrl} alt="" class="avatar" />
							<span class="user-name">{nombre}</span>
						{/if}
						<SignOutButton redirectUrl="/sign-in" asChild>
							{#snippet children({ signOut })}
								<Button
									variant="outline"
									size="sm"
									type="button"
									onclick={signOut}
									class="border-white bg-transparent text-white hover:border-primary hover:bg-primary hover:text-white"
								>
									Cerrar sesión
								</Button>
							{/snippet}
						</SignOutButton>
					</div>
				</header>
				<main class="content">
					{@render children()}
				</main>
			</div>
		</div>
	{/if}
{/snippet}

{#if publishableKey}
	<ClerkProvider>
		{@render app()}
	</ClerkProvider>
{:else}
	{@render app()}
{/if} 
