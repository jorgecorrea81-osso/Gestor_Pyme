<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatearDinero, formatearFecha } from '#lib/formato';

	let { data, form } = $props();

	let enviandoId = $state('');
</script>

<svelte:head>
	<title>Cobranza · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<h1 class="page-title">Cobranza</h1>
		<p class="page-lead">
			Cartera pendiente total:
			<span class="amount">{formatearDinero(data.carteraTotal)} MXN</span>
		</p>
	</div>

	{#if form?.error}
		<p class="notice notice-error">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="notice notice-ok">Recordatorio enviado para {form.numero}.</p>
	{/if}

	<div class="card table-wrap">
		<table class="data">
			<thead>
				<tr>
					<th>Cliente</th>
					<th>Número</th>
					<th>Fecha</th>
					<th>Total</th>
					<th>Pagado</th>
					<th>Pendiente</th>
					<th>Días</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#if data.cartera.length === 0}
					<tr>
						<td class="empty" colspan="8">No hay saldos pendientes.</td>
					</tr>
				{:else}
					{#each data.cartera as cotizacion (cotizacion.id)}
						<tr class={cotizacion.dias > 30 ? 'row-vencida' : cotizacion.dias > 15 ? 'row-alerta' : ''}>
							<td>
								<div>{cotizacion.cliente.nombre}</div>
								{#if cotizacion.cliente.empresa}
									<div class="muted">{cotizacion.cliente.empresa}</div>
								{/if}
							</td>
							<td>
								<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
									{cotizacion.numero}
								</a>
							</td>
							<td>{formatearFecha(cotizacion.fecha)}</td>
							<td>{formatearDinero(cotizacion.total)}</td>
							<td>{formatearDinero(cotizacion.pagado)}</td>
							<td>{formatearDinero(cotizacion.saldoPendiente)}</td>
							<td>{cotizacion.dias}</td>
							<td>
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
									<button type="submit" class="btn btn-ghost btn-small" disabled={enviandoId === cotizacion.id}>
										{enviandoId === cotizacion.id ? 'Enviando…' : 'Enviar recordatorio'}
									</button>
								</form>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</div>
