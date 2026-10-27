<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';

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
			<span class={cliente.activo ? 'badge badge-activo' : 'badge badge-inactivo'}>
				{cliente.activo ? 'Activo' : 'Inactivo'}
			</span>
		</div>
		{#if cliente.empresa}
			<p class="page-lead">{cliente.empresa}</p>
		{/if}
	</div>

	<div class="kpi-grid kpi-grid-3">
		{#each kpis as kpi (kpi.etiqueta)}
			<article class="card kpi">
				<p class="kpi-label">{kpi.etiqueta}</p>
				<p class="kpi-value">{formatearDinero(kpi.valor)}</p>
			</article>
		{/each}
	</div>

	<section class="card card-pad">
		<h2 class="section-title">Datos del cliente</h2>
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
	</section>

	<section class="card">
		<div class="card-head">
			<h2 class="section-title">Cotizaciones</h2>
		</div>
		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th>Número</th>
						<th>Estado</th>
						<th>Fecha</th>
						<th>Vencimiento</th>
						<th>Total</th>
						<th>Cobrado</th>
					</tr>
				</thead>
				<tbody>
					{#if data.cotizaciones.length === 0}
						<tr>
							<td class="empty" colspan="6">Este cliente no tiene cotizaciones.</td>
						</tr>
					{:else}
						{#each data.cotizaciones as cotizacion (cotizacion.id)}
							<tr>
								<td>
									<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
								</td>
								<td>{etiquetaEstado(cotizacion.estado)}</td>
								<td>{formatearFecha(cotizacion.fecha)}</td>
								<td>{formatearFecha(cotizacion.vencimiento)}</td>
								<td>{formatearDinero(cotizacion.total)}</td>
								<td>{formatearDinero(cotizacion.pagado)}</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</section>

	{#if cliente.activo}
		<section class="card card-pad">
			<h2 class="section-title">Desactivar cliente</h2>
			<p class="page-lead">El cliente deja de mostrarse en el listado. Sus cotizaciones se conservan.</p>
			{#if form?.errors?.form}
				<p class="notice notice-error">{form.errors.form}</p>
			{/if}
			<form
				method="POST"
				action="?/desactivar"
				class="form-actions"
				use:enhance={({ cancel }) => {
					if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) cancel();
				}}
			>
				<button type="submit" class="btn btn-danger">Desactivar cliente</button>
			</form>
		</section>
	{/if}
</div>
