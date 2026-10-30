<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import {
		claseBadgeAntiguedad,
		claseFilaAntiguedad,
		etiquetaAntiguedad
	} from '#lib/antiguedad';
	import { formatearDinero, formatearFecha } from '#lib/formato';
	import GraficaSaldos from '#lib/components/GraficaSaldos.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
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
	let filtroAntiguedad = $state(/** @type {string | null} */ (null));

	const segmentoActivo = $derived(data.saldos.find((segmento) => segmento.clave === filtro) ?? null);
	const carteraVisible = $derived(
		data.cartera.filter((cotizacion) => {
			if (segmentoActivo && !segmentoActivo.clienteIds.includes(cotizacion.cliente.id)) return false;
			if (filtroAntiguedad && cotizacion.rango !== filtroAntiguedad) return false;
			return true;
		})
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
		<p class="page-lead">
			La cartera solo resta pagos ya aplicados a cada factura. El saldo a favor de los clientes se
			muestra aparte y no se descuenta aquí hasta que se aplique desde el perfil del cliente.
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
		<CardHeader>
			<CardTitle><h2 class="section-title">Antigüedad</h2></CardTitle>
			{#if filtroAntiguedad}
				<CardAction>
					<Button type="button" variant="outline" size="sm" onclick={() => (filtroAntiguedad = null)}>
						Ver todos los rangos
					</Button>
				</CardAction>
			{/if}
		</CardHeader>
		<CardContent>
			<ul class="antiguedad-leyenda" aria-label="Leyenda de antigüedad">
				{#each data.antiguedad as rango (rango.clave)}
					<li>
						<button
							type="button"
							class="antiguedad-filtro {claseFilaAntiguedad(rango.clave)}"
							class:is-activo={filtroAntiguedad === rango.clave}
							aria-pressed={filtroAntiguedad === rango.clave}
							onclick={() => (filtroAntiguedad = filtroAntiguedad === rango.clave ? null : rango.clave)}
						>
							<span class="badge {claseBadgeAntiguedad(rango.clave)}">{rango.etiqueta}</span>
							<span class="antiguedad-conteo">{rango.cantidad}</span>
							<span class="muted">{formatearDinero(rango.saldo)}</span>
						</button>
					</li>
				{/each}
			</ul>
		</CardContent>
	</Card>

	<Card>
		<div class="tabla-escritorio">
			<Table class="min-w-[52rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Cliente</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Pagado</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Pendiente</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Antigüedad</TableHead>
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
							<TableRow class={claseFilaAntiguedad(cotizacion.rango)}>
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
								<TableCell class="whitespace-normal">
									<div class="antiguedad-celda">
										<Badge variant="outline" class="badge {claseBadgeAntiguedad(cotizacion.rango)}">
											{etiquetaAntiguedad(cotizacion.rango)}
										</Badge>
										<span class="muted">{cotizacion.dias} días</span>
									</div>
								</TableCell>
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
		</div>

		<div class="lista-movil">
			{#if carteraVisible.length === 0}
				<p class="empty">No hay saldos pendientes.</p>
			{:else}
				{#each carteraVisible as cotizacion (cotizacion.id)}
					<Card class="lista-movil-card shadow-none {claseFilaAntiguedad(cotizacion.rango)}">
						<CardHeader class="gap-2">
							<CardTitle class="text-base">
								<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
									{cotizacion.numero}
								</a>
							</CardTitle>
							<div class="antiguedad-celda">
								<Badge variant="outline" class="badge {claseBadgeAntiguedad(cotizacion.rango)}">
									{etiquetaAntiguedad(cotizacion.rango)}
								</Badge>
								<span class="muted">{cotizacion.dias} días</span>
							</div>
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
									<dt>Pendiente</dt>
									<dd class="amount">{formatearDinero(cotizacion.saldoPendiente)}</dd>
								</div>
								<div>
									<dt>Pagado / Total</dt>
									<dd>
										{formatearDinero(cotizacion.pagado)} / {formatearDinero(cotizacion.total)}
									</dd>
								</div>
							</dl>
							<div class="lista-movil-acciones">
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
							</div>
						</CardContent>
					</Card>
				{/each}
			{/if}
		</div>
	</Card>

	{#if data.creditoTotal > 0}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Saldo a favor</h2></CardTitle>
			</CardHeader>
			<CardContent class="grid gap-3">
				<p class="page-lead">
					Total disponible:
					<span class="amount">{formatearDinero(data.creditoTotal)} MXN</span>
					· no reduce la cartera pendiente.
				</p>
				<ul class="credito-lista">
					{#each data.creditos as cliente (cliente.id)}
						<li>
							<div class="min-w-0">
								<a class="link" href={resolve('/clientes/[id]', { id: cliente.id })}>
									{cliente.nombre}
								</a>
								{#if cliente.empresa}
									<p class="muted">{cliente.empresa}</p>
								{/if}
							</div>
							<span class="amount">{formatearDinero(cliente.credito)}</span>
						</li>
					{/each}
				</ul>
			</CardContent>
		</Card>
	{/if}
</div>

<style>
	.antiguedad-leyenda {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
	}

	.antiguedad-filtro {
		display: grid;
		gap: 0.35rem;
		width: 100%;
		padding: 0.75rem;
		border: 1px solid var(--border);
		border-radius: 0.75rem;
		text-align: left;
		cursor: pointer;
	}

	.antiguedad-filtro.is-activo {
		outline: 2px solid var(--color-primary-dark);
		outline-offset: 1px;
	}

	.antiguedad-conteo {
		font-size: 1.25rem;
		font-weight: 700;
		color: var(--color-ink);
	}

	.antiguedad-celda {
		display: grid;
		gap: 0.25rem;
	}

	.credito-lista {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.credito-lista li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--border);
	}

	.credito-lista li:last-child {
		padding-bottom: 0;
		border-bottom: 0;
	}
</style>
