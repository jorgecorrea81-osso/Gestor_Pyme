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

<div class="mx-auto flex max-w-6xl flex-col gap-4">
	<div>
		<h1 class="text-2xl font-semibold">Cobranza</h1>
		<p class="mt-1 text-lg font-medium text-slate-800">
			Cartera pendiente total: {formatearDinero(data.carteraTotal)} MXN
		</p>
	</div>

	{#if form?.error}
		<p class="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
			Recordatorio enviado para {form.numero}.
		</p>
	{/if}

	<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
		<table class="min-w-full text-left text-sm">
			<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
				<tr>
					<th class="px-4 py-3 font-medium">Cliente</th>
					<th class="px-4 py-3 font-medium">Número</th>
					<th class="px-4 py-3 font-medium">Fecha</th>
					<th class="px-4 py-3 font-medium">Total</th>
					<th class="px-4 py-3 font-medium">Pagado</th>
					<th class="px-4 py-3 font-medium">Pendiente</th>
					<th class="px-4 py-3 font-medium">Días</th>
					<th class="px-4 py-3 font-medium"></th>
				</tr>
			</thead>
			<tbody>
				{#if data.cartera.length === 0}
					<tr>
						<td class="px-4 py-8 text-slate-500" colspan="8">No hay saldos pendientes.</td>
					</tr>
				{:else}
					{#each data.cartera as cotizacion (cotizacion.id)}
						<tr
							class="border-t border-slate-100 {cotizacion.dias > 30
								? 'bg-red-50'
								: cotizacion.dias > 15
									? 'bg-yellow-50'
									: ''}"
						>
							<td class="px-4 py-3">
								<div>{cotizacion.cliente.nombre}</div>
								{#if cotizacion.cliente.empresa}
									<div class="text-xs text-slate-500">{cotizacion.cliente.empresa}</div>
								{/if}
							</td>
							<td class="px-4 py-3 font-medium">
								<a class="text-indigo-700 hover:underline" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
									{cotizacion.numero}
								</a>
							</td>
							<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cotizacion.fecha)}</td>
							<td class="px-4 py-3 whitespace-nowrap">{formatearDinero(cotizacion.total)}</td>
							<td class="px-4 py-3 whitespace-nowrap">{formatearDinero(cotizacion.pagado)}</td>
							<td class="px-4 py-3 font-medium whitespace-nowrap">{formatearDinero(cotizacion.saldoPendiente)}</td>
							<td class="px-4 py-3">{cotizacion.dias}</td>
							<td class="px-4 py-3">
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
									<button
										type="submit"
										class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60"
										disabled={enviandoId === cotizacion.id}
									>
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
