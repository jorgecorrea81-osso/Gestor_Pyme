<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ArchivosCliente from '#lib/components/ArchivosCliente.svelte';
	import { etiquetaTipo } from '#lib/archivos-cliente';
	import { etiquetaMetodo } from '#lib/cotizacion';
	import { etiquetaEstado, formatearDinero, formatearFecha } from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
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
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';

	let { data, form } = $props();

	const cliente = $derived(data.cliente);
	const totales = $derived(data.totales);
	/** @type {{ id: string, file: File, tipo: string }[]} */
	let archivosNuevos = $state([]);
	let archivosBloqueados = $state(false);
	let enviandoArchivos = $state(false);
	let enviandoCredito = $state(false);
	let facturaCredito = $state('');
	let montoCredito = $state('');

	const kpis = $derived([
		{ etiqueta: 'Facturado', valor: totales.facturado },
		{ etiqueta: 'Cobrado', valor: totales.cobrado },
		{ etiqueta: 'Pendiente', valor: totales.pendiente },
		{ etiqueta: 'A favor', valor: totales.aFavor }
	]);

	const facturaSeleccionada = $derived(
		data.facturasAbiertas.find((factura) => factura.id === facturaCredito) ?? null
	);
	const maximoAplicable = $derived(
		Math.min(totales.aFavor, facturaSeleccionada?.saldoFactura ?? totales.aFavor)
	);

	$effect(() => {
		if (data.facturasAbiertas.length === 1 && !facturaCredito) {
			facturaCredito = data.facturasAbiertas[0].id;
		}
	});

</script>

<style>
	.documento-lista {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.documento-lista li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--border);
	}

	.documento-lista li:last-child {
		padding-bottom: 0;
		border-bottom: 0;
	}
</style>

<svelte:head>
	<title>{cliente.nombre} · Clientes · GestorPyme</title>
</svelte:head>

<div class="page">
	<div>
		<a class="link back-link" href={resolve('/clientes')}>Volver al listado</a>
		<div class="actions">
			<h1 class="page-title">{cliente.nombre}</h1>
			<Badge
				variant="outline"
				class={cliente.activo ? 'badge badge-activo' : 'badge badge-inactivo'}
			>
				{cliente.activo ? 'Activo' : 'Inactivo'}
			</Badge>
			{#if !cliente.activo && cliente.saldoPendiente > 0}
				<Badge
					variant="outline"
					class="border-transparent bg-[var(--color-highlight-soft)] text-[var(--color-ink)]"
				>
					Saldo pendiente
				</Badge>
			{/if}
		</div>
		{#if cliente.empresa}
			<p class="page-lead">{cliente.empresa}</p>
		{/if}
	</div>

	<div class="kpi-grid kpi-grid-4">
		{#each kpis as kpi (kpi.etiqueta)}
			<Card class="kpi">
				<p class="kpi-label">{kpi.etiqueta}</p>
				<p class="kpi-value">{formatearDinero(kpi.valor)}</p>
			</Card>
		{/each}
	</div>
	<p class="page-lead">
		La cartera pendiente solo baja con aplicaciones a facturas. El saldo a favor se muestra aparte y no se
		resta automáticamente de la deuda.
	</p>
	{#if cliente.avisoAFavor}
		<p class="notice notice-warn">{cliente.avisoAFavor}</p>
	{/if}
	{#if form?.accion === 'aplicarCredito' && form.flash}
		<p class="notice notice-ok">{form.flash}</p>
	{/if}
	{#if form?.accion === 'aplicarCredito' && form.errors?.credito}
		<p class="notice notice-error">{form.errors.credito}</p>
	{/if}

	{#if totales.aFavor > 0}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Aplicar saldo a favor</h2></CardTitle>
			</CardHeader>
			<CardContent class="grid gap-3">
				<p class="page-lead">
					Disponible: {formatearDinero(totales.aFavor)} MXN. Elige una factura FACTURADA con saldo y el
					monto a aplicar (no puede superar el crédito ni el pendiente de la factura).
				</p>
				{#if data.facturasAbiertas.length === 0}
					<p class="page-lead">No hay facturas abiertas para aplicar este crédito.</p>
				{:else}
					<form
						method="POST"
						action="?/aplicarCredito"
						class="grid gap-3 sm:grid-cols-3"
						use:enhance={() => {
							enviandoCredito = true;
							return async ({ result, update }) => {
								await update();
								enviandoCredito = false;
								if (result.type === 'success') {
									montoCredito = '';
								}
							};
						}}
					>
						<div class="grid gap-2">
							<Label for="credito-factura">Factura</Label>
							<Select type="single" name="cotizacionId" required bind:value={facturaCredito}>
								<SelectTrigger id="credito-factura" class="w-full" aria-label="Factura">
									<SelectValue placeholder="Elige una factura" />
								</SelectTrigger>
								<SelectContent>
									{#each data.facturasAbiertas as factura (factura.id)}
										<SelectItem
											value={factura.id}
											label={`${factura.numero} · pendiente ${formatearDinero(factura.saldoFactura)}`}
										>
											{factura.numero} · pendiente {formatearDinero(factura.saldoFactura)}
										</SelectItem>
									{/each}
								</SelectContent>
							</Select>
						</div>
						<div class="grid gap-2">
							<Label for="credito-monto">Monto a aplicar</Label>
							<Input
								id="credito-monto"
								name="monto"
								type="number"
								inputmode="decimal"
								step="0.01"
								min="0.01"
								max={maximoAplicable || undefined}
								required
								bind:value={montoCredito}
								placeholder={maximoAplicable ? String(maximoAplicable) : ''}
							/>
						</div>
						<div class="flex items-end">
							<Button
								type="submit"
								disabled={enviandoCredito || !facturaCredito || !montoCredito}
							>
								{enviandoCredito ? 'Aplicando…' : 'Aplicar crédito'}
							</Button>
						</div>
					</form>
				{/if}
			</CardContent>
		</Card>
	{/if}

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Datos del cliente</h2></CardTitle>
		</CardHeader>
		<CardContent>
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
		</CardContent>
	</Card>

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Documentos</h2></CardTitle>
		</CardHeader>
		<CardContent class="grid gap-4">
			{#if form?.accion === 'agregarArchivos' || form?.accion === 'eliminarArchivo'}
				{#if form.errors?.archivos}
					<p class="notice notice-error">{form.errors.archivos}</p>
				{/if}
				{#if form.flash}
					<p class="notice {form.archivosFallidos?.length ? 'notice-warn' : 'notice-ok'}">{form.flash}</p>
				{/if}
			{/if}

			{#if data.archivos.length === 0}
				<p class="page-lead">Este cliente no tiene documentos.</p>
			{:else}
				<ul class="documento-lista">
					{#each data.archivos as archivo (archivo.id)}
						<li>
							<div class="min-w-0">
								<p>{etiquetaTipo(archivo.tipo)}</p>
								<p class="break-all">{archivo.nombreOriginal}</p>
								<p class="muted">{formatearFecha(archivo.creadoEn)}</p>
							</div>
							<div class="actions">
								<Button
									variant="outline"
									size="sm"
									href={resolve('/clientes/[id]/archivos/[archivoId]', {
										id: cliente.id,
										archivoId: archivo.id
									})}
									target="_blank"
									rel="noopener"
								>
									Ver/Descargar
								</Button>
								<form
									method="POST"
									action="?/eliminarArchivo"
									use:enhance={({ cancel }) => {
										if (!confirm('¿Eliminar este documento?')) cancel();
									}}
								>
									<input type="hidden" name="archivoId" value={archivo.id} />
									<Button type="submit" variant="destructive" size="sm">Eliminar</Button>
								</form>
							</div>
						</li>
					{/each}
				</ul>
			{/if}

			<form
				method="POST"
				enctype="multipart/form-data"
				action="?/agregarArchivos"
				class="grid gap-3"
				use:enhance={() => {
					enviandoArchivos = true;
					return async ({ result, update }) => {
						await update();
						enviandoArchivos = false;
						if (result.type === 'success') archivosNuevos = [];
						else archivosNuevos = [...archivosNuevos];
					};
				}}
			>
				<ArchivosCliente
					bind:archivos={archivosNuevos}
					bind:bloqueado={archivosBloqueados}
					existentes={data.archivos.length}
					errorServidor={form?.accion === 'agregarArchivos' ? (form.errors?.archivos ?? '') : ''}
				/>
				{#if data.archivos.length < 5}
					<Button
						type="submit"
						disabled={enviandoArchivos || archivosBloqueados || archivosNuevos.length === 0 || archivosNuevos.some((archivo) => !archivo.tipo)}
					>
						{enviandoArchivos ? 'Guardando…' : 'Agregar documentos'}
					</Button>
				{/if}
			</form>
		</CardContent>
	</Card>

	<Card>
		<CardHeader class="border-b">
			<CardTitle><h2 class="section-title">Cotizaciones</h2></CardTitle>
		</CardHeader>
		<CardContent class="px-0">
			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Número</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Estado</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Vencimiento</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Total</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cobrado</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if data.cotizaciones.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={6}>Este cliente no tiene cotizaciones.</TableCell>
						</TableRow>
					{:else}
						{#each data.cotizaciones as cotizacion (cotizacion.id)}
							<TableRow>
								<TableCell class="whitespace-normal">
									<a class="link" href={resolve('/cotizaciones/[id]', { id: cotizacion.id })}>
										{cotizacion.numero}
									</a>
								</TableCell>
								<TableCell class="whitespace-normal">{etiquetaEstado(cotizacion.estado)}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.fecha)}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cotizacion.vencimiento)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(cotizacion.total)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(cotizacion.pagado)}</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</CardContent>
	</Card>

	<Card>
		<CardHeader class="border-b">
			<CardTitle><h2 class="section-title">Pagos</h2></CardTitle>
		</CardHeader>
		<CardContent class="px-0">
			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Monto</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Método</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Referencia</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cotización</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if data.pagos.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={5}>
								Este cliente no tiene pagos registrados.
							</TableCell>
						</TableRow>
					{:else}
						{#each data.pagos as pago (pago.id)}
							<TableRow>
								<TableCell class="whitespace-normal">{formatearFecha(pago.fecha)}</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(pago.monto)}</TableCell>
								<TableCell class="whitespace-normal">{etiquetaMetodo(pago.metodo)}</TableCell>
								<TableCell class="whitespace-normal">{pago.referencia || '—'}</TableCell>
								<TableCell class="whitespace-normal">
									{#if pago.cotizacion}
										<a class="link" href={resolve('/cotizaciones/[id]', { id: pago.cotizacion.id })}>
											{pago.cotizacion.numero}
										</a>
									{:else}
										—
									{/if}
								</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</CardContent>
	</Card>

	{#if cliente.activo}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Desactivar cliente</h2></CardTitle>
			</CardHeader>
			<CardContent>
			<p class="page-lead">El cliente deja de mostrarse en el listado. Sus cotizaciones se conservan.</p>
			{#if form?.errors?.form}
				<p class="notice notice-error">{form.errors.form}</p>
			{/if}
			{#if cliente.saldoPendiente > 0}
				<p class="page-lead">{cliente.avisoSaldo}</p>
			{/if}
			<form
				method="POST"
				action="?/desactivar"
				class="form-actions"
				use:enhance={({ cancel }) => {
					if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) cancel();
				}}
			>
				<span class="inline-flex" title={cliente.avisoSaldo || undefined}>
					<Button type="submit" variant="destructive" disabled={cliente.saldoPendiente > 0}>
						Desactivar cliente
					</Button>
				</span>
			</form>
			</CardContent>
		</Card>
	{:else}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Reactivar cliente</h2></CardTitle>
			</CardHeader>
			<CardContent>
			{#if form?.errors?.form}
				<p class="notice notice-error">{form.errors.form}</p>
			{/if}
			<form method="POST" action="?/reactivar" class="form-actions" use:enhance>
				<Button type="submit">Reactivar</Button>
			</form>
			</CardContent>
		</Card>
	{/if}
</div>
