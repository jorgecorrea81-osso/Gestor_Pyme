<script>
	import { resolve } from '$app/paths';
	import { Bar, Doughnut } from 'svelte-chartjs';
	import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
	import { claseEstado, etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';

	Chart.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

	let { data } = $props();

	const kpis = $derived([
		{ etiqueta: 'Facturado este mes', valor: formatearDinero(data.totalFacturado), icono: 'factura' },
		{ etiqueta: 'Cobrado este mes', valor: formatearDinero(data.totalCobrado), icono: 'cobro' },
		{ etiqueta: 'Cartera pendiente', valor: formatearDinero(data.carteraPendiente), icono: 'cartera' },
		{ etiqueta: 'Cotizaciones activas', valor: String(data.cotsActivas), icono: 'activas' }
	]);

	let colorBarra = $state('');
	let colorLinea = $state('');
	let colorFondo = $state('');
	let colorEstado = $state({
		BORRADOR: '',
		ENVIADA: '',
		APROBADA: '',
		RECHAZADA: '',
		FACTURADA: '',
		PAGADA: ''
	});

	$effect(() => {
		const estilo = getComputedStyle(document.documentElement);
		const leer = (nombre) => estilo.getPropertyValue(nombre).trim();
		colorBarra = leer('--color-blue');
		colorLinea = leer('--border');
		colorFondo = leer('--surface');
		colorEstado = {
			BORRADOR: leer('--chart-6'),
			ENVIADA: leer('--chart-2'),
			APROBADA: leer('--chart-1'),
			RECHAZADA: leer('--chart-5'),
			FACTURADA: leer('--chart-3'),
			PAGADA: leer('--chart-4')
		};
	});

	const chartData = $derived({
		labels: data.ingresosPorMes.map((mes) => mes.etiqueta),
		datasets: [
			{
				label: 'Cobrado',
				data: data.ingresosPorMes.map((mes) => mes.total),
				backgroundColor: colorBarra,
				borderRadius: 4,
				maxBarThickness: 28
			}
		]
	});

	const chartOptions = $derived({
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { display: false } },
		scales: {
			x: {
				grid: { display: false },
				ticks: { color: colorEstado.BORRADOR, font: { family: 'Inter', size: 12 } }
			},
			y: {
				beginAtZero: true,
				ticks: { maxTicksLimit: 6, color: colorEstado.BORRADOR, font: { family: 'Inter', size: 12 } },
				grid: { color: colorLinea }
			}
		}
	});

	const donaData = $derived({
		labels: data.cotsPorEstado.map((item) => etiquetaEstado(item.estado)),
		datasets: [
			{
				data: data.cotsPorEstado.map((item) => item.total),
				backgroundColor: data.cotsPorEstado.map((item) => colorEstado[item.estado] || colorBarra),
				borderWidth: 2,
				borderColor: colorFondo
			}
		]
	});

	const donaOptions = $derived({
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: {
				position: 'bottom',
				labels: {
					boxWidth: 10,
					boxHeight: 10,
					color: colorEstado.BORRADOR,
					font: { family: 'Inter', size: 12 }
				}
			}
		}
	});
</script>

<svelte:head>
	<title>Dashboard · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<h1 class="page-title">Dashboard</h1>
		<p class="page-lead">Resumen del mes y de la cartera del despacho.</p>
	</div>

	<div class="kpi-grid kpi-grid-4">
		{#each kpis as kpi (kpi.etiqueta)}
			<Card class="kpi {kpi.icono === 'cartera' ? 'is-highlight' : ''}">
				<div class="kpi-top">
					<p class="kpi-label">{kpi.etiqueta}</p>
					<span class="kpi-icon">
						{#if kpi.icono === 'factura'}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
								<path stroke-linecap="round" stroke-linejoin="round" d="M7 3.5h7.5L19 8v12.5H7z" />
								<path stroke-linecap="round" d="M14.5 3.5V8H19M9.5 12.5h5M9.5 16h5" />
							</svg>
						{:else if kpi.icono === 'cobro'}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
								<circle cx="12" cy="12" r="8" />
								<path stroke-linecap="round" d="M12 8v8M9.5 10.5c.4-.8 1.2-1.2 2.5-1.2 1.5 0 2.5.7 2.5 1.8S13.6 13 12 13s-2.5.6-2.5 1.8 1 1.8 2.5 1.8c1.3 0 2.1-.4 2.5-1.2" />
							</svg>
						{:else if kpi.icono === 'cartera'}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
								<rect x="3.5" y="7" width="17" height="12" rx="1.5" />
								<path stroke-linecap="round" d="M3.5 11h17M16 15h2" />
							</svg>
						{:else}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
								<rect x="5" y="3.5" width="14" height="17" rx="1.5" />
								<path stroke-linecap="round" d="M8.5 8h7M8.5 12h7M8.5 16h4" />
							</svg>
						{/if}
					</span>
				</div>
				<p class="kpi-value">{kpi.valor}</p>
			</Card>
		{/each}
	</div>

	<div class="charts">
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Ingresos de los últimos 6 meses</h2></CardTitle>
			</CardHeader>
			<CardContent>
				<div class="chart-box">
					<Bar data={chartData} options={chartOptions} />
				</div>
			</CardContent>
		</Card>
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Cotizaciones por estado</h2></CardTitle>
			</CardHeader>
			<CardContent>
				<div class="chart-box">
					<Doughnut data={donaData} options={donaOptions} />
				</div>
			</CardContent>
		</Card>
	</div>

	<div class="split">
		<Card>
			<CardHeader class="border-b">
				<CardTitle><h2 class="section-title">Últimas cotizaciones</h2></CardTitle>
			</CardHeader>
			<CardContent class="px-0">
				<Table class="min-w-[40rem]">
					<TableHeader>
						<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
							<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
							<TableHead class="text-[var(--color-primary-dark)]">Cliente</TableHead>
							<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
							<TableHead class="text-[var(--color-primary-dark)]">Estado</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{#if data.ultimasCots.length === 0}
							<TableRow>
								<TableCell class="empty whitespace-normal" colspan={4}>Todavía no hay cotizaciones.</TableCell>
							</TableRow>
						{:else}
							{#each data.ultimasCots as cotizacion (cotizacion.id)}
								<TableRow>
									<TableCell class="whitespace-normal align-top">
										<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
											{cotizacion.numero}
										</a>
										<div class="muted">{formatearFecha(cotizacion.fecha)}</div>
									</TableCell>
									<TableCell class="whitespace-normal align-top">{cotizacion.cliente.nombre}</TableCell>
									<TableCell class="whitespace-normal align-top">{formatearDinero(cotizacion.total)}</TableCell>
									<TableCell class="whitespace-normal align-top">
										<Badge variant="outline" class={claseEstado(cotizacion.estado)}>
											{etiquetaEstado(cotizacion.estado)}
										</Badge>
									</TableCell>
								</TableRow>
							{/each}
						{/if}
					</TableBody>
				</Table>
			</CardContent>
		</Card>

		<Card>
			<CardHeader class="border-b">
				<CardTitle><h2 class="section-title">Clientes con mayor saldo</h2></CardTitle>
			</CardHeader>
			<CardContent class="px-0">
				<Table>
					<TableHeader>
						<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
							<TableHead class="text-[var(--color-primary-dark)]">Cliente</TableHead>
							<TableHead class="text-[var(--color-primary-dark)]">Pendiente</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{#if data.topClientes.length === 0}
							<TableRow>
								<TableCell class="empty whitespace-normal" colspan={2}>No hay saldos pendientes.</TableCell>
							</TableRow>
						{:else}
							{#each data.topClientes as cliente (cliente.id)}
								<TableRow>
									<TableCell class="whitespace-normal align-top">
										<a class="link" href={resolve('/clientes/[id]', { id: cliente.id })}>
											{cliente.nombre}
										</a>
										{#if cliente.empresa}
											<div class="muted">{cliente.empresa}</div>
										{/if}
									</TableCell>
									<TableCell class="whitespace-normal align-top">{formatearDinero(cliente.pendiente)}</TableCell>
								</TableRow>
							{/each}
						{/if}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	</div>
</div>
