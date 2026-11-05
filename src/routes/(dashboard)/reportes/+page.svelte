<script>
	import { resolve } from '$app/paths';
	import { etiquetaEstado } from '#lib/formato';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger,
		SelectValue
	} from '#lib/components/ui/select/index.js';

	let { data } = $props();

	const estados = ['BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA'];
	const periodoInicial = data.periodo;
	const reportesIniciales = data.reportes;

	/** @type {Record<string, { desde: string, hasta: string, clienteId: string, estado: string, busquedaCliente: string }>} */
	let filtrosPorReporte = $state(
		Object.fromEntries(
			reportesIniciales.map((reporte) => [
				reporte.id,
				{
					desde: periodoInicial.desde,
					hasta: periodoInicial.hasta,
					clienteId: '',
					estado: '',
					busquedaCliente: ''
				}
			])
		)
	);

	/**
	 * @param {string} reporteId
	 * @param {'xlsx' | 'csv' | 'pdf'} formato
	 */
	function urlDescarga(reporteId, formato) {
		const f = filtrosPorReporte[reporteId];
		const params = new URLSearchParams({ formato });
		if (f.desde) params.set('desde', f.desde);
		if (f.hasta) params.set('hasta', f.hasta);
		if (f.clienteId) params.set('clienteId', f.clienteId);
		if (f.estado) params.set('estado', f.estado);
		return `${resolve('/reportes/[reporte]', { reporte: reporteId })}?${params.toString()}`;
	}

	/**
	 * @param {typeof data.reportes[number]} reporte
	 */
	function clientesFiltrados(reporte) {
		const consulta = (filtrosPorReporte[reporte.id]?.busquedaCliente ?? '').trim().toLowerCase();
		if (!consulta) return data.clientes;
		return data.clientes.filter((cliente) =>
			[cliente.nombre, cliente.empresa].some((valor) => (valor ?? '').toLowerCase().includes(consulta))
		);
	}

	/**
	 * @param {string} clienteId
	 */
	function etiquetaCliente(clienteId) {
		const cliente = data.clientes.find((item) => item.id === clienteId);
		if (!cliente) return 'Todos';
		return cliente.empresa ? `${cliente.nombre} · ${cliente.empresa}` : cliente.nombre;
	}
</script>

<svelte:head>
	<title>Reportes · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<h1 class="page-title">Reportes</h1>
		<p class="page-lead">Descarga reportes de cobranza, cotizaciones y clientes en Excel, CSV o PDF.</p>
	</div>

	<div class="reportes-grid">
		{#each data.reportes as reporte (reporte.id)}
			{@const f = filtrosPorReporte[reporte.id]}
			{@const usaFechas = reporte.filtros.includes('fechas')}
			{@const usaCliente =
				reporte.filtros.includes('cliente') || reporte.filtros.includes('clienteObligatorio')}
			{@const clienteObligatorio = reporte.filtros.includes('clienteObligatorio')}
			{@const usaEstado = reporte.filtros.includes('estado')}
			{@const listos = !clienteObligatorio || Boolean(f.clienteId)}

			<Card>
				<CardHeader>
					<CardTitle><h2 class="section-title">{reporte.titulo}</h2></CardTitle>
				</CardHeader>
				<CardContent class="grid gap-4">
					<p class="page-lead">{reporte.descripcion}</p>

					<div class="filters filters-reportes">
						{#if usaFechas}
							<div class="grid gap-2">
								<Label for="desde-{reporte.id}">Desde</Label>
								<Input
									id="desde-{reporte.id}"
									type="date"
									bind:value={filtrosPorReporte[reporte.id].desde}
								/>
							</div>
							<div class="grid gap-2">
								<Label for="hasta-{reporte.id}">Hasta</Label>
								<Input
									id="hasta-{reporte.id}"
									type="date"
									bind:value={filtrosPorReporte[reporte.id].hasta}
								/>
							</div>
						{/if}

						{#if usaCliente}
							<div class="grid gap-2 {usaFechas ? 'col-span-full' : ''}">
								<Label for="buscar-cliente-{reporte.id}">
									Cliente{clienteObligatorio ? ' (obligatorio)' : ''}
								</Label>
								<Input
									id="buscar-cliente-{reporte.id}"
									type="search"
									placeholder="Buscar cliente…"
									bind:value={filtrosPorReporte[reporte.id].busquedaCliente}
								/>
								<Select
									type="single"
									value={f.clienteId || 'todos'}
									onValueChange={(valor) => {
										filtrosPorReporte[reporte.id].clienteId =
											!valor || valor === 'todos' ? '' : valor;
									}}
								>
									<SelectTrigger class="w-full">
										<SelectValue placeholder={clienteObligatorio ? 'Elige un cliente' : 'Todos'} />
									</SelectTrigger>
									<SelectContent>
										{#if !clienteObligatorio}
											<SelectItem value="todos" label="Todos">Todos</SelectItem>
										{/if}
										{#each clientesFiltrados(reporte) as cliente (cliente.id)}
											<SelectItem
												value={cliente.id}
												label="{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}"
											>
												{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
											</SelectItem>
										{/each}
									</SelectContent>
								</Select>
								{#if f.clienteId}
									<p class="muted">Seleccionado: {etiquetaCliente(f.clienteId)}</p>
								{/if}
							</div>
						{/if}

						{#if usaEstado}
							<div class="grid gap-2">
								<Label for="estado-{reporte.id}">Estado</Label>
								<Select
									type="single"
									value={f.estado || 'todos'}
									onValueChange={(valor) => {
										filtrosPorReporte[reporte.id].estado =
											!valor || valor === 'todos' ? '' : valor;
									}}
								>
									<SelectTrigger id="estado-{reporte.id}" class="w-full">
										<SelectValue placeholder="Todos" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="todos" label="Todos">Todos</SelectItem>
										{#each estados as estado (estado)}
											<SelectItem value={estado} label={etiquetaEstado(estado)}>
												{etiquetaEstado(estado)}
											</SelectItem>
										{/each}
									</SelectContent>
								</Select>
							</div>
						{/if}
					</div>

					{#if !listos}
						<p class="notice notice-warn">Elige un cliente para descargar este reporte.</p>
					{/if}

					<div class="actions">
						<Button href={listos ? urlDescarga(reporte.id, 'xlsx') : undefined} disabled={!listos}>
							Excel
						</Button>
						<Button
							variant="outline"
							href={listos ? urlDescarga(reporte.id, 'csv') : undefined}
							disabled={!listos}
						>
							CSV
						</Button>
						<Button
							variant="outline"
							href={listos ? urlDescarga(reporte.id, 'pdf') : undefined}
							disabled={!listos}
						>
							PDF
						</Button>
					</div>
				</CardContent>
			</Card>
		{/each}
	</div>
</div>

<style>
	.reportes-grid {
		display: grid;
		gap: calc(var(--space) * 3);
		grid-template-columns: 1fr;
	}

	.filters-reportes {
		padding: 0;
		border-bottom: 0;
		grid-template-columns: 1fr;
	}

	@media (min-width: 640px) {
		.reportes-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.filters-reportes {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
