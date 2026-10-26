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

<div class="mx-auto flex max-w-6xl flex-col gap-5">
	<div>
		<a class="text-sm text-indigo-700 hover:underline" href={resolve('/clientes')}>Volver al listado</a>
		<div class="mt-2 flex flex-wrap items-center gap-3">
			<h1 class="text-2xl font-semibold">{cliente.nombre}</h1>
			<span
				class="rounded-full px-2.5 py-0.5 text-xs font-medium {cliente.activo
					? 'bg-emerald-100 text-emerald-800'
					: 'bg-slate-200 text-slate-600'}"
			>
				{cliente.activo ? 'Activo' : 'Inactivo'}
			</span>
		</div>
		{#if cliente.empresa}
			<p class="mt-1 text-sm text-slate-600">{cliente.empresa}</p>
		{/if}
	</div>

	<div class="grid gap-3 sm:grid-cols-3">
		{#each kpis as kpi (kpi.etiqueta)}
			<article class="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
				<p class="text-sm text-slate-500">{kpi.etiqueta}</p>
				<p class="mt-1 text-2xl font-semibold">{formatearDinero(kpi.valor)}</p>
			</article>
		{/each}
	</div>

	<section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
		<h2 class="text-base font-semibold">Datos del cliente</h2>
		<dl class="mt-4 grid gap-4 text-sm sm:grid-cols-2">
			<div>
				<dt class="text-slate-500">RFC</dt>
				<dd class="mt-0.5 font-medium">{cliente.rfc || '—'}</dd>
			</div>
			<div>
				<dt class="text-slate-500">Correo</dt>
				<dd class="mt-0.5 font-medium">{cliente.correo}</dd>
			</div>
			<div>
				<dt class="text-slate-500">Teléfono</dt>
				<dd class="mt-0.5 font-medium">{cliente.telefono || '—'}</dd>
			</div>
			<div>
				<dt class="text-slate-500">Fecha de alta</dt>
				<dd class="mt-0.5 font-medium">{formatearFecha(cliente.creadoEn)}</dd>
			</div>
			<div class="sm:col-span-2">
				<dt class="text-slate-500">Dirección</dt>
				<dd class="mt-0.5 font-medium">{cliente.direccion || '—'}</dd>
			</div>
			<div class="sm:col-span-2">
				<dt class="text-slate-500">Notas</dt>
				<dd class="mt-0.5 font-medium whitespace-pre-wrap">{cliente.notas || '—'}</dd>
			</div>
		</dl>
	</section>

	<section class="rounded-xl border border-slate-200 bg-white shadow-sm">
		<div class="border-b border-slate-200 px-5 py-4">
			<h2 class="text-base font-semibold">Cotizaciones</h2>
		</div>
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Número</th>
						<th class="px-4 py-3 font-medium">Estado</th>
						<th class="px-4 py-3 font-medium">Fecha</th>
						<th class="px-4 py-3 font-medium">Vencimiento</th>
						<th class="px-4 py-3 font-medium">Total</th>
						<th class="px-4 py-3 font-medium">Cobrado</th>
					</tr>
				</thead>
				<tbody>
					{#if data.cotizaciones.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan="6">Este cliente no tiene cotizaciones.</td>
						</tr>
					{:else}
						{#each data.cotizaciones as cotizacion (cotizacion.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3 font-medium">
									<a
										class="text-indigo-700 hover:underline"
										href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}
									>
										{cotizacion.numero}
									</a>
								</td>
								<td class="px-4 py-3">{etiquetaEstado(cotizacion.estado)}</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cotizacion.fecha)}</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cotizacion.vencimiento)}</td>
								<td class="px-4 py-3">{formatearDinero(cotizacion.total)}</td>
								<td class="px-4 py-3">{formatearDinero(cotizacion.pagado)}</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</section>

	{#if cliente.activo}
		<section class="rounded-xl border border-red-200 bg-white p-5">
			<h2 class="text-base font-semibold text-red-800">Desactivar cliente</h2>
			<p class="mt-1 text-sm text-slate-600">
				El cliente deja de mostrarse en el listado. Sus cotizaciones se conservan.
			</p>
			{#if form?.errors?.form}
				<p class="mt-3 text-sm text-red-700">{form.errors.form}</p>
			{/if}
			<form
				method="POST"
				action="?/desactivar"
				class="mt-4"
				use:enhance={({ cancel }) => {
					if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) cancel();
				}}
			>
				<button
					type="submit"
					class="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
				>
					Desactivar cliente
				</button>
			</form>
		</section>
	{/if}
</div>
