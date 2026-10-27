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

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Cotizaciones</h1>
			<p class="page-lead">Presupuestos del despacho y su estado.</p>
		</div>
		<a href={resolve('/cotizaciones/nueva')} class="btn btn-primary">Nueva cotización</a>
	</div>

	<div class="card">
		<div class="filters filters-2">
			<label class="label" for="filtro-estado">
				Estado
				<select id="filtro-estado" class="control" bind:value={filtroEstado}>
					<option value="">Todos</option>
					{#each estados as estado (estado)}
						<option value={estado}>{etiquetaEstado(estado)}</option>
					{/each}
				</select>
			</label>
			<label class="label" for="filtro-cliente">
				Cliente
				<select id="filtro-cliente" class="control" bind:value={filtroCliente}>
					<option value="">Todos</option>
					{#each clientes as cliente (cliente.id)}
						<option value={cliente.id}>
							{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
						</option>
					{/each}
				</select>
			</label>
		</div>

		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th>Número</th>
						<th>Cliente</th>
						<th>Fecha</th>
						<th>Vencimiento</th>
						<th>Total</th>
						<th>Estado</th>
					</tr>
				</thead>
				<tbody>
					{#if filtradas.length === 0}
						<tr>
							<td class="empty" colspan="6">
								{data.cotizaciones.length === 0
									? 'Todavía no hay cotizaciones.'
									: 'Ninguna cotización coincide con los filtros.'}
							</td>
						</tr>
					{:else}
						{#each filtradas as cotizacion (cotizacion.id)}
							<tr>
								<td>
									<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
								</td>
								<td>
									<div>{cotizacion.cliente.nombre}</div>
									{#if cotizacion.cliente.empresa}
										<div class="muted">{cotizacion.cliente.empresa}</div>
									{/if}
								</td>
								<td>{formatearFecha(cotizacion.fecha)}</td>
								<td>{formatearFecha(cotizacion.vencimiento)}</td>
								<td>{formatearDinero(cotizacion.total)}</td>
								<td>
									<span class={claseEstado(cotizacion.estado)}>{etiquetaEstado(cotizacion.estado)}</span>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</div>
</div>
