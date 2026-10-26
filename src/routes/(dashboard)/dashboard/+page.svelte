<script>
	import { resolve } from '$app/paths';
	import { Bar, Doughnut } from 'svelte-chartjs';
	import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
	import { claseEstado, etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';

	Chart.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

	let { data } = $props();

	const kpis = $derived([
		{ etiqueta: 'Facturado este mes', valor: formatearDinero(data.totalFacturado), icono: 'factura' },
		{ etiqueta: 'Cobrado este mes', valor: formatearDinero(data.totalCobrado), icono: 'cobro' },
		{ etiqueta: 'Cartera pendiente', valor: formatearDinero(data.carteraPendiente), icono: 'cartera' },
		{ etiqueta: 'Cotizaciones activas', valor: String(data.cotsActivas), icono: 'activas' }
	]);

	const coloresEstado = {
		BORRADOR: '#94a3b8',
		ENVIADA: '#f59e0b',
		APROBADA: '#16a34a',
		RECHAZADA: '#dc2626',
		FACTURADA: '#7c3aed',
		PAGADA: '#0d9488'
	};

	const chartData = $derived({
		labels: data.ingresosPorMes.map((mes) => mes.etiqueta),
		datasets: [
			{
				label: 'Cobrado',
				data: data.ingresosPorMes.map((mes) => mes.total),
				backgroundColor: '#4f46e5',
				borderRadius: 6
			}
		]
	});

	const chartOptions = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { display: false } },
		scales: {
			y: { beginAtZero: true, ticks: { maxTicksLimit: 6 } }
		}
	};

	const donaData = $derived({
		labels: data.cotsPorEstado.map((item) => etiquetaEstado(item.estado)),
		datasets: [
			{
				data: data.cotsPorEstado.map((item) => item.total),
				backgroundColor: data.cotsPorEstado.map((item) => coloresEstado[item.estado]),
				borderWidth: 0
			}
		]
	});

	const donaOptions = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { position: 'bottom' } }
	};
</script>

<svelte:head>
	<title>Dashboard · GestorPyme</title>
</svelte:head>

<div class="mx-auto flex max-w-6xl flex-col gap-5">
	<div>
		<h1 class="text-2xl font-semibold">Dashboard</h1>
		<p class="mt-1 text-sm text-slate-600">Resumen del mes y de la cartera del despacho.</p>
	</div>

	<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		{#each kpis as kpi (kpi.etiqueta)}
			<article class="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
				<div class="flex items-center justify-between gap-3">
					<p class="text-sm text-slate-500">{kpi.etiqueta}</p>
					<span class="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
						{#if kpi.icono === 'factura'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
								<path d="M7 3h8l4 4v14H7z" />
								<path d="M15 3v4h4M9 12h6M9 16h6" />
							</svg>
						{:else if kpi.icono === 'cobro'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
								<circle cx="12" cy="12" r="8" />
								<path d="M12 8v8M9.5 10.5c.4-.8 1.2-1.2 2.5-1.2 1.5 0 2.5.7 2.5 1.8S13.6 13 12 13s-2.5.6-2.5 1.8 1 1.8 2.5 1.8c1.3 0 2.1-.4 2.5-1.2" />
							</svg>
						{:else if kpi.icono === 'cartera'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
								<rect x="3" y="7" width="18" height="12" rx="2" />
								<path d="M3 11h18M16 15h2" />
							</svg>
						{:else}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
								<path d="M8 6h8M8 10h8M8 14h5" />
								<rect x="5" y="3" width="14" height="18" rx="2" />
							</svg>
						{/if}
					</span>
				</div>
				<p class="mt-3 text-2xl font-semibold">{kpi.valor}</p>
			</article>
		{/each}
	</div>

	<div class="grid gap-4 lg:grid-cols-5">
		<section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
			<h2 class="text-base font-semibold">Ingresos de los últimos 6 meses</h2>
			<div class="mt-4 h-72">
				<Bar data={chartData} options={chartOptions} />
			</div>
		</section>
		<section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
			<h2 class="text-base font-semibold">Cotizaciones por estado</h2>
			<div class="mt-4 h-72">
				<Doughnut data={donaData} options={donaOptions} />
			</div>
		</section>
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
			<div class="border-b border-slate-200 px-5 py-4">
				<h2 class="text-base font-semibold">Últimas cotizaciones</h2>
			</div>
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Número</th>
						<th class="px-4 py-3 font-medium">Cliente</th>
						<th class="px-4 py-3 font-medium">Total</th>
						<th class="px-4 py-3 font-medium">Estado</th>
					</tr>
				</thead>
				<tbody>
					{#if data.ultimasCots.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan="4">Todavía no hay cotizaciones.</td>
						</tr>
					{:else}
						{#each data.ultimasCots as cotizacion (cotizacion.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3 font-medium">
									<a class="text-indigo-700 hover:underline" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
									<div class="text-xs text-slate-500">{formatearFecha(cotizacion.fecha)}</div>
								</td>
								<td class="px-4 py-3">{cotizacion.cliente.nombre}</td>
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
		</section>

		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
			<div class="border-b border-slate-200 px-5 py-4">
				<h2 class="text-base font-semibold">Clientes con mayor saldo</h2>
			</div>
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Cliente</th>
						<th class="px-4 py-3 font-medium">Pendiente</th>
					</tr>
				</thead>
				<tbody>
					{#if data.topClientes.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan="2">No hay saldos pendientes.</td>
						</tr>
					{:else}
						{#each data.topClientes as cliente (cliente.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3">
									<a class="font-medium text-indigo-700 hover:underline" href={resolve('/clientes/[id]', { id: cliente.id })}>
										{cliente.nombre}
									</a>
									{#if cliente.empresa}
										<div class="text-xs text-slate-500">{cliente.empresa}</div>
									{/if}
								</td>
								<td class="px-4 py-3 font-medium whitespace-nowrap">{formatearDinero(cliente.pendiente)}</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</section>
	</div>
</div>
