<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';

	let { data, form } = $props();

	const cliente = $derived(data.cliente);
	const totales = $derived(data.totales);

	const kpis = $derived([
		{ etiqueta: 'Facturado', valor: totales.facturado },
		{ etiqueta: 'Cobrado', valor: totales.cobrado },
		{ etiqueta: 'Pendiente', valor: totales.pendiente }
	]);

</script>

<svelte:head>
	<title>{cliente.nombre} · Clientes · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<a class="link back-link" href={resolve('/clientes')}>Volver al listado</a>
		<div class="actions">
			<h1 class="page-title">{cliente.nombre}</h1>
			<Badge
				variant="outline"
				class={cliente.activo ? 'badge badge-activo' : 'badge badge-inactivo'}
			>
				{cliente.activo ? 'Activo' : 'Inactivo'}
			</Badge>
			{#if !cliente.activo && cliente.saldoPendiente > 0}
				<Badge
					variant="outline"
					class="border-transparent bg-[var(--color-highlight-soft)] text-[var(--color-ink)]"
				>
					Saldo pendiente
				</Badge>
			{/if}
		</div>
		{#if cliente.empresa}
			<p class="page-lead">{cliente.empresa}</p>
		{/if}
	</div>

	<div class="kpi-grid kpi-grid-3">
		{#each kpis as kpi (kpi.etiqueta)}
			<Card class="kpi">
				<p class="kpi-label">{kpi.etiqueta}</p>
				<p class="kpi-value">{formatearDinero(kpi.valor)}</p>
			</Card>
		{/each}
	</div>

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Datos del cliente</h2></CardTitle>
		</CardHeader>
		<CardContent>
		<dl class="meta meta-2">
			<div>
				<dt>RFC</dt>
				<dd>{cliente.rfc || '—'}</dd>
			</div>
			<div>
				<dt>Correo</dt>
				<dd>{cliente.correo}</dd>
			</div>
			<div>
				<dt>Teléfono</dt>
				<dd>{cliente.telefono || '—'}</dd>
			</div>
			<div>
				<dt>Fecha de alta</dt>
				<dd>{formatearFecha(cliente.creadoEn)}</dd>
			</div>
			<div class="span-2">
				<dt>Dirección</dt>
				<dd>{cliente.direccion || '—'}</dd>
			</div>
			<div class="span-2">
				<dt>Notas</dt>
				<dd>{cliente.notas || '—'}</dd>
			</div>
		</dl>
		</CardContent>
	</Card>

	<Card>
		<CardHeader class="border-b">
			<CardTitle><h2 class="section-title">Cotizaciones</h2></CardTitle>
		</CardHeader>
		<CardContent class="px-0">
			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Estado</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Vencimiento</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cobrado</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if data.cotizaciones.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={6}>Este cliente no tiene cotizaciones.</TableCell>
						</TableRow>
					{:else}
						{#each data.cotizaciones as cotizacion (cotizacion.id)}
							<TableRow>
								<TableCell class="whitespace-normal">
									<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
								</TableCell>
								<TableCell class="whitespace-normal">{etiquetaEstado(cotizacion.estado)}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.fecha)}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.vencimiento)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(cotizacion.total)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(cotizacion.pagado)}</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</CardContent>
	</Card>

	{#if cliente.activo}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Desactivar cliente</h2></CardTitle>
			</CardHeader>
			<CardContent>
			<p class="page-lead">El cliente deja de mostrarse en el listado. Sus cotizaciones se conservan.</p>
			{#if form?.errors?.form}
				<p class="notice notice-error">{form.errors.form}</p>
			{/if}
			{#if cliente.saldoPendiente > 0}
				<p class="page-lead">{cliente.avisoSaldo}</p>
			{/if}
			<form
				method="POST"
				action="?/desactivar"
				class="form-actions"
				use:enhance={({ cancel }) => {
					if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) cancel();
				}}
			>
				<span class="inline-flex" title={cliente.avisoSaldo || undefined}>
					<Button type="submit" variant="destructive" disabled={cliente.saldoPendiente > 0}>
						Desactivar cliente
					</Button>
				</span>
			</form>
			</CardContent>
		</Card>
	{:else}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Reactivar cliente</h2></CardTitle>
			</CardHeader>
			<CardContent>
			{#if form?.errors?.form}
				<p class="notice notice-error">{form.errors.form}</p>
			{/if}
			<form method="POST" action="?/reactivar" class="form-actions" use:enhance>
				<Button type="submit">Reactivar</Button>
			</form>
			</CardContent>
		</Card>
	{/if}
</div>
