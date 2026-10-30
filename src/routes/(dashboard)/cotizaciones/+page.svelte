<script>
	import { resolve } from '$app/paths';
	import { claseEstado, etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger,
		SelectValue
	} from '#lib/components/ui/select/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';

	let { data } = $props();

	let filtroEstado = $state('');
	let filtroCliente = $state('');

	const estados = ['BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA'];

	const clientes = $derived.by(() => {
		/** @type {typeof data.cotizaciones[number]['cliente'][]} */
		const lista = [];
		for (const cotizacion of data.cotizaciones) {
			if (!lista.some((cliente) => cliente.id === cotizacion.clienteId)) lista.push(cotizacion.cliente);
		}
		return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
	});

	const filtradas = $derived(
		data.cotizaciones.filter((cotizacion) => {
			if (filtroEstado && cotizacion.estado !== filtroEstado) return false;
			if (filtroCliente && cotizacion.clienteId !== filtroCliente) return false;
			return true;
		})
	);
</script>

<svelte:head>
	<title>Cotizaciones · GestorPyme</title>
</svelte:head>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Cotizaciones</h1>
			<p class="page-lead">Presupuestos del despacho y su estado.</p>
		</div>
		<Button href={resolve('/cotizaciones/nueva')}>Nueva cotización</Button>
	</div>

	<Card>
		<div class="filters filters-2">
			<div class="grid gap-2">
				<Label for="filtro-estado">Estado</Label>
				<Select
					type="single"
					value={filtroEstado || 'todos'}
					onValueChange={(valor) => {
						filtroEstado = !valor || valor === 'todos' ? '' : valor;
					}}
				>
					<SelectTrigger id="filtro-estado" class="w-full">
						<SelectValue placeholder="Todos" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="todos" label="Todos">Todos</SelectItem>
						{#each estados as estado (estado)}
							<SelectItem value={estado} label={etiquetaEstado(estado)}>{etiquetaEstado(estado)}</SelectItem>
						{/each}
					</SelectContent>
				</Select>
			</div>
			<div class="grid gap-2">
				<Label for="filtro-cliente">Cliente</Label>
				<Select
					type="single"
					value={filtroCliente || 'todos'}
					onValueChange={(valor) => {
						filtroCliente = !valor || valor === 'todos' ? '' : valor;
					}}
				>
					<SelectTrigger id="filtro-cliente" class="w-full">
						<SelectValue placeholder="Todos" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="todos" label="Todos">Todos</SelectItem>
						{#each clientes as cliente (cliente.id)}
							<SelectItem
								value={cliente.id}
								label="{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}"
							>
								{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
							</SelectItem>
						{/each}
					</SelectContent>
				</Select>
			</div>
		</div>

		<div class="tabla-escritorio">
			<Table class="min-w-[48rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cliente</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Vencimiento</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Estado</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if filtradas.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={6}>
								{data.cotizaciones.length === 0
									? 'Todavía no hay cotizaciones.'
									: 'Ninguna cotización coincide con los filtros.'}
							</TableCell>
						</TableRow>
					{:else}
						{#each filtradas as cotizacion (cotizacion.id)}
							<TableRow>
								<TableCell class="whitespace-normal">
									<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
								</TableCell>
								<TableCell class="whitespace-normal">
									<div>{cotizacion.cliente.nombre}</div>
									{#if cotizacion.cliente.empresa}
										<div class="muted">{cotizacion.cliente.empresa}</div>
									{/if}
								</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.fecha)}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.vencimiento)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(cotizacion.total)}</TableCell>
								<TableCell class="whitespace-normal">
									<Badge variant="outline" class={claseEstado(cotizacion.estado)}>
										{etiquetaEstado(cotizacion.estado)}
									</Badge>
								</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</div>

		<div class="lista-movil">
			{#if filtradas.length === 0}
				<p class="empty">
					{data.cotizaciones.length === 0
						? 'Todavía no hay cotizaciones.'
						: 'Ninguna cotización coincide con los filtros.'}
				</p>
			{:else}
				{#each filtradas as cotizacion (cotizacion.id)}
					<Card class="lista-movil-card shadow-none">
						<CardHeader class="gap-2">
							<CardTitle class="text-base">
								<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
									{cotizacion.numero}
								</a>
							</CardTitle>
							<Badge variant="outline" class={claseEstado(cotizacion.estado)}>
								{etiquetaEstado(cotizacion.estado)}
							</Badge>
						</CardHeader>
						<CardContent>
							<dl class="lista-movil-meta">
								<div>
									<dt>Cliente</dt>
									<dd>
										{cotizacion.cliente.nombre}
										{#if cotizacion.cliente.empresa}
											<span class="muted"> · {cotizacion.cliente.empresa}</span>
										{/if}
									</dd>
								</div>
								<div>
									<dt>Fecha</dt>
									<dd>{formatearFecha(cotizacion.fecha)}</dd>
								</div>
								<div>
									<dt>Vencimiento</dt>
									<dd>{formatearFecha(cotizacion.vencimiento)}</dd>
								</div>
								<div>
									<dt>Total</dt>
									<dd class="amount">{formatearDinero(cotizacion.total)}</dd>
								</div>
							</dl>
						</CardContent>
					</Card>
				{/each}
			{/if}
		</div>
	</Card>
</div>
