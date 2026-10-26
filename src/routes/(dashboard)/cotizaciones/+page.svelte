<script>
	import { resolve } from '$app/paths';
	import { claseEstado, etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';

	let { data } = $props();

	let filtroEstado = $state('');
	let filtroCliente = $state('');

	const estados = ['BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA', 'PAGADA'];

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

<div class="mx-auto flex max-w-6xl flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold">Cotizaciones</h1>
			<p class="mt-1 text-sm text-slate-600">Presupuestos del despacho y su estado.</p>
		</div>
		<a
			href={resolve('/cotizaciones/nueva')}
			class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
		>
			Nueva cotización
		</a>
	</div>

	<div class="rounded-xl border border-slate-200 bg-white shadow-sm">
		<div class="grid gap-3 border-b border-slate-200 px-4 py-3 sm:grid-cols-2">
			<label class="grid gap-1 text-sm font-medium text-slate-700" for="filtro-estado">
				Estado
				<select
					id="filtro-estado"
					class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					bind:value={filtroEstado}
				>
					<option value="">Todos</option>
					{#each estados as estado (estado)}
						<option value={estado}>{etiquetaEstado(estado)}</option>
					{/each}
				</select>
			</label>
			<label class="grid gap-1 text-sm font-medium text-slate-700" for="filtro-cliente">
				Cliente
				<select
					id="filtro-cliente"
					class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					bind:value={filtroCliente}
				>
					<option value="">Todos</option>
					{#each clientes as cliente (cliente.id)}
						<option value={cliente.id}>
							{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
						</option>
					{/each}
				</select>
			</label>
		</div>

		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Número</th>
						<th class="px-4 py-3 font-medium">Cliente</th>
						<th class="px-4 py-3 font-medium">Fecha</th>
						<th class="px-4 py-3 font-medium">Vencimiento</th>
						<th class="px-4 py-3 font-medium">Total</th>
						<th class="px-4 py-3 font-medium">Estado</th>
					</tr>
				</thead>
				<tbody>
					{#if filtradas.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan="6">
								{data.cotizaciones.length === 0
									? 'Todavía no hay cotizaciones.'
									: 'Ninguna cotización coincide con los filtros.'}
							</td>
						</tr>
					{:else}
						{#each filtradas as cotizacion (cotizacion.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3 font-medium">
									<a
										class="text-indigo-700 hover:underline"
										href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}
									>
										{cotizacion.numero}
									</a>
								</td>
								<td class="px-4 py-3">
									<div>{cotizacion.cliente.nombre}</div>
									{#if cotizacion.cliente.empresa}
										<div class="text-xs text-slate-500">{cotizacion.cliente.empresa}</div>
									{/if}
								</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cotizacion.fecha)}</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cotizacion.vencimiento)}</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearDinero(cotizacion.total)}</td>
								<td class="px-4 py-3">
									<span class="rounded-full px-2.5 py-0.5 text-xs font-medium {claseEstado(cotizacion.estado)}">
										{etiquetaEstado(cotizacion.estado)}
									</span>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</div>
</div>
