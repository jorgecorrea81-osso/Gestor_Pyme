<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatearDinero, formatearFecha } from '#lib/formato';
	import GraficaSaldos from '#lib/components/GraficaSaldos.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardAction, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';

	let { data, form } = $props();

	let enviandoId = $state('');
	let filtro = $state(/** @type {string | null} */ (null));

	const segmentoActivo = $derived(data.saldos.find((segmento) => segmento.clave === filtro) ?? null);
	const carteraVisible = $derived(
		segmentoActivo
			? data.cartera.filter((cotizacion) => segmentoActivo.clienteIds.includes(cotizacion.cliente.id))
			: data.cartera
	);
</script>

<svelte:head>
	<title>Cobranza · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<h1 class="page-title">Cobranza</h1>
		<p class="page-lead">
			Facturas sin pago o con pago parcial. Cartera pendiente total:
			<span class="amount">{formatearDinero(data.carteraTotal)} MXN</span>
		</p>
	</div>

	{#if form?.error}
		<p class="notice notice-error">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="notice notice-ok">Recordatorio enviado para {form.numero}.</p>
	{/if}

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Saldo pendiente por cliente</h2></CardTitle>
			{#if segmentoActivo}
				<CardAction>
					<Button type="button" variant="outline" size="sm" onclick={() => (filtro = null)}>
						Ver todos
					</Button>
				</CardAction>
			{/if}
		</CardHeader>
		<CardContent>
			{#if data.saldos.length === 0}
				<p class="page-lead">Sin saldos pendientes</p>
			{:else}
				<GraficaSaldos
					segmentos={data.saldos}
					total={data.carteraTotal}
					seleccionado={filtro}
					alSeleccionar={(segmento) => (filtro = segmento.clave)}
				/>
			{/if}
		</CardContent>
	</Card>

	<Card>
		<Table class="min-w-[52rem]">
			<TableHeader>
				<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
					<TableHead class="text-[var(--color-primary-dark)]">Cliente</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Pagado</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Pendiente</TableHead>
					<TableHead class="text-[var(--color-primary-dark)]">Días</TableHead>
					<TableHead></TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{#if carteraVisible.length === 0}
					<TableRow>
						<TableCell class="empty whitespace-normal" colspan={8}>No hay saldos pendientes.</TableCell>
					</TableRow>
				{:else}
					{#each carteraVisible as cotizacion (cotizacion.id)}
						<TableRow class={cotizacion.dias > 30 ? 'row-vencida' : cotizacion.dias > 15 ? 'row-alerta' : ''}>
							<TableCell class="whitespace-normal">
								<div>{cotizacion.cliente.nombre}</div>
								{#if cotizacion.cliente.empresa}
									<div class="muted">{cotizacion.cliente.empresa}</div>
								{/if}
							</TableCell>
							<TableCell class="whitespace-normal">
								<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
									{cotizacion.numero}
								</a>
							</TableCell>
							<TableCell class="whitespace-normal">{formatearFecha(cotizacion.fecha)}</TableCell>
							<TableCell class="whitespace-normal">{formatearDinero(cotizacion.total)}</TableCell>
							<TableCell class="whitespace-normal">{formatearDinero(cotizacion.pagado)}</TableCell>
							<TableCell class="whitespace-normal">{formatearDinero(cotizacion.saldoPendiente)}</TableCell>
							<TableCell class="whitespace-normal">{cotizacion.dias}</TableCell>
							<TableCell class="whitespace-normal">
								<form
									method="POST"
									action="?/enviarRecordatorio"
									use:enhance={() => {
										enviandoId = cotizacion.id;
										return async ({ update }) => {
											await update();
											enviandoId = '';
										};
									}}
								>
									<input type="hidden" name="id" value={cotizacion.id} />
									<Button type="submit" variant="outline" size="sm" disabled={enviandoId === cotizacion.id}>
										{enviandoId === cotizacion.id ? 'Enviando…' : 'Enviar recordatorio'}
									</Button>
								</form>
							</TableCell>
						</TableRow>
					{/each}
				{/if}
			</TableBody>
		</Table>
	</Card>
</div>
