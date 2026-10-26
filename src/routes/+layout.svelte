<script>
    import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$env/static/public';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { ClerkProvider, SignOutButton } from 'svelte-clerk';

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
</svelte:head>

{#snippet app()}
	{#if isSignIn}
		{@render children()}
	{:else}
		<div class="min-h-screen bg-slate-100 text-slate-900 md:grid md:grid-cols-[240px_1fr]">
			<aside
				class="border-b border-slate-200 bg-slate-950 text-slate-100 md:border-r md:border-b-0"
			>
				<div class="px-5 py-5">
					<p class="text-xs font-medium tracking-wide text-indigo-300">Despacho</p>
					<p class="text-lg font-semibold">GestorPyme</p>
				</div>
				<nav class="flex gap-1 overflow-x-auto px-3 pb-4 md:flex-col md:px-3">
					{#each links as link (link.href)}
						<a
							href={link.href}
							class="rounded-md px-3 py-2 text-sm whitespace-nowrap {page.url.pathname ===
								link.href || page.url.pathname.startsWith(link.href + '/')
								? 'bg-indigo-500 text-white'
								: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
						>
							{link.label}
						</a>
					{/each}
				</nav>
			</aside>

			<div class="flex min-w-0 flex-col">
				<header
					class="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 md:px-6"
				>
					<p class="text-sm text-slate-500">Clientes, cotizaciones y cobranza</p>
					<div class="flex items-center gap-3">
						{#if data.user}
							<img
								src={data.user.imageUrl}
								alt=""
								class="h-9 w-9 rounded-full bg-slate-200 object-cover"
							/>
							<span class="hidden text-sm font-medium sm:inline">{nombre}</span>
						{/if}
						<SignOutButton
							redirectUrl="/sign-in"
							class="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
						>
							Cerrar sesión
						</SignOutButton>
					</div>
				</header>
				<main class="flex-1 px-4 py-6 md:px-6">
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
