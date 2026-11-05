<script>
	import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { ClerkProvider, SignOutButton } from 'svelte-clerk';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import Users from '@lucide/svelte/icons/users';
	import FileText from '@lucide/svelte/icons/file-text';
	import Wallet from '@lucide/svelte/icons/wallet';
	import FileBarChart from '@lucide/svelte/icons/file-bar-chart';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Menu from '@lucide/svelte/icons/menu';
	import X from '@lucide/svelte/icons/x';

	let { children, data } = $props();

	const links = [
		{ href: '/dashboard', label: 'Dashboard', icono: LayoutDashboard },
		{ href: '/clientes', label: 'Clientes', icono: Users },
		{ href: '/cotizaciones', label: 'Cotizaciones', icono: FileText },
		{ href: '/cobranza', label: 'Cobranza', icono: Wallet },
		{ href: '/reportes', label: 'Reportes', icono: FileBarChart }
	];

	let menuAbierto = $state(false);

	const isSignIn = $derived(
		page.url.pathname === '/sign-in' || page.url.pathname.startsWith('/sign-in/')
	);

	const nombre = $derived(
		data.user?.fullName ||
			[data.user?.firstName, data.user?.lastName].filter(Boolean).join(' ') ||
			'Usuario'
	);

	const correo = $derived.by(() => {
		const usuario = data.user;
		if (!usuario) return '';
		const lista = Array.isArray(usuario.emailAddresses) ? usuario.emailAddresses : [];
		const principal = lista.find((item) => item.id === usuario.primaryEmailAddressId);
		return principal?.emailAddress || lista[0]?.emailAddress || '';
	});

	const iniciales = $derived.by(() => {
		const partes = nombre.split(/\s+/).filter(Boolean);
		const letras = partes
			.slice(0, 2)
			.map((parte) => parte[0])
			.join('');
		return (letras || 'U').toUpperCase();
	});

	const publishableKey = PUBLIC_CLERK_PUBLISHABLE_KEY;

	$effect(() => {
		page.url.pathname;
		menuAbierto = false;
	});

	/** @param {string} href */
	function esActivo(href) {
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}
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

{#snippet app()}
	{#if isSignIn}
		{@render children()}
	{:else}
		<div class="shell">
			{#if menuAbierto}
				<button type="button" class="sidebar-backdrop" aria-label="Cerrar menú" onclick={() => (menuAbierto = false)}></button>
			{/if}

			<aside class="sidebar" class:is-open={menuAbierto} id="menu-principal">
				<div class="sidebar-head">
					<p class="brand-kicker">
						<img class="brand-mark" src="/oso-blanco.png" alt="" width="28" height="28" />
						Despacho
					</p>
					<button type="button" class="sidebar-close" aria-label="Cerrar menú" onclick={() => (menuAbierto = false)}>
						<X size={20} />
					</button>
				</div>

				{#if data.user}
					<div class="sidebar-user">
						{#if data.user.imageUrl}
							<img class="avatar" src={data.user.imageUrl} alt="" />
						{:else}
							<span class="avatar avatar-fallback" aria-hidden="true">{iniciales}</span>
						{/if}
						<div class="sidebar-user-text">
							<p class="user-name">{nombre}</p>
							{#if correo}
								<p class="user-email" title={correo}>{correo}</p>
							{/if}
						</div>
					</div>
				{/if}

				<Separator class="sidebar-separator bg-white/20" />

				<nav class="nav" aria-label="Principal">
					{#each links as link (link.href)}
						{@const Icono = link.icono}
						<a
							href={link.href}
							class="nav-link"
							class:is-active={esActivo(link.href)}
							onclick={() => (menuAbierto = false)}
						>
							<Icono class="nav-icon" size={18} strokeWidth={1.75} />
							{link.label}
						</a>
					{/each}
				</nav>

				<div class="sidebar-foot">
					<SignOutButton redirectUrl="/sign-in" asChild>
						{#snippet children({ signOut })}
							<button type="button" class="nav-link" onclick={signOut}>
								<LogOut class="nav-icon" size={18} strokeWidth={1.75} />
								Cerrar sesión
							</button>
						{/snippet}
					</SignOutButton>
				</div>
			</aside>

			<div class="workspace">
				<header class="mobile-bar">
					<img class="brand-mark" src="/oso-blanco.png" alt="" width="28" height="28" />
					<span>Despacho</span>
					<button
						type="button"
						class="menu-button"
						aria-label="Abrir menú"
						aria-expanded={menuAbierto}
						aria-controls="menu-principal"
						onclick={() => (menuAbierto = true)}
					>
						<Menu size={22} />
					</button>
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
