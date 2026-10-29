<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { ETIQUETAS_TRANSICION, METODOS_PAGO, etiquetaMetodo } from '#lib/cotizacion';
	import {
		claseEstado,
		etiquetaEstado,
		formatearDinero,
		formatearFecha,
		formatearFechaHora
	} from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardAction, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Dialog, DialogContent, DialogHeader, DialogTitle } from '#lib/components/ui/dialog/index.js';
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

	let showPago = $state(false);
	let confirmDelete = $state(false);
	let pagoId = $state('');
	let enviandoPago = $state(false);
	let metodoPago = $state(METODOS_PAGO[0]?.value ?? '');

	/** @param {number} pendiente @param {number} total */
	function clasePendiente(pendiente, total) {
		if (pendiente <= 0) return 'saldo-ok';
		if (pendiente < total) return 'saldo-parcial';
		return 'saldo-pendiente';
	}

	/** @param {string} id */
	function pedirEliminar(id) {
		pagoId = id;
		confirmDelete = true;
	}

	function abrirPago() {
		metodoPago = METODOS_PAGO[0]?.value ?? '';
		showPago = true;
	}

	/** @param {boolean} abierto */
	function alCambiarPago(abierto) {
		if (!abierto && enviandoPago) showPago = true;
	}

	/** @param {boolean} abierto */
	function alCambiarEliminar(abierto) {
		if (!abierto && enviandoPago) confirmDelete = true;
	}

	const cotizacion = $derived(data.cotizacion);
	const avisoUrl = $derived(page.url.searchParams.get('aviso'));

	function hoy() {
		const ahora = new Date();
		const mes = String(ahora.getMonth() + 1).padStart(2, '0');
		const dia = String(ahora.getDate()).padStart(2, '0');
		return `${ahora.getFullYear()}-${mes}-${dia}`;
	}

	$effect(() => {
		if (form?.accion === 'registrarPago' && form?.error) showPago = true;
		if (form?.accion === 'eliminarPago' && form?.error) confirmDelete = true;
	});
</script>

<svelte:head>
	<title>{cotizacion.numero} · Cotizaciones · GestorPyme</title>
</svelte:head>

<div class="page">
	<div class="page-head">
		<div>
			<a class="link back-link" href={resolve('/cotizaciones')}>Volver al listado</a>
			<div class="actions">
				<h1 class="page-title">{cotizacion.numero}</h1>
				<Badge variant="outline" class={claseEstado(cotizacion.estado)}>
					{etiquetaEstado(cotizacion.estado)}
				</Badge>
			</div>
			<p class="page-lead">
				<a class="link" href={resolve('/clientes/[id]', { id: cotizacion.cliente.id })}>
					{cotizacion.cliente.nombre}
				</a>
				{#if cotizacion.cliente.empresa}
					· {cotizacion.cliente.empresa}
				{/if}
			</p>
		</div>
		<div class="actions">
			<Button
				variant="outline"
				href={resolve('/cotizaciones/[id]/pdf', { id: cotizacion.id })}
				target="_blank"
				rel="noopener"
			>
				Descargar PDF
			</Button>
			{#if cotizacion.estado === 'BORRADOR' || cotizacion.estado === 'RECHAZADA'}
				<Button variant="outline" href={resolve('/cotizaciones/[id]/editar', { id: cotizacion.id })}>
					{cotizacion.estado === 'RECHAZADA' ? 'Editar' : 'Editar borrador'}
				</Button>
			{/if}
			{#each data.transiciones as destino (destino)}
				{#if destino !== 'RECHAZADA' && destino !== 'FACTURADA'}
					<form method="POST" action="?/cambiarEstado" use:enhance>
						<input type="hidden" name="estado" value={destino} />
						<Button type="submit">{ETIQUETAS_TRANSICION[destino]}</Button>
					</form>
				{/if}
			{/each}
		</div>
	</div>

	{#if form?.error}
		<p class="notice notice-error">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="notice notice-ok">
			{form.aviso ??
				(form.accion === 'registrarPago'
					? `Pago registrado. Saldo pendiente: ${formatearDinero(form.saldoPendiente)}`
					: form.accion === 'eliminarPago'
						? `Pago eliminado. Saldo pendiente: ${formatearDinero(form.saldoPendiente)}`
						: 'Estado actualizado.')}
		</p>
	{/if}
	{#if avisoUrl === 'correo'}
		<p class="notice notice-warn">La cotización quedó enviada, pero el correo no se pudo entregar.</p>
	{/if}

	{#if data.transiciones.includes('RECHAZADA')}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Rechazar</h2></CardTitle>
			</CardHeader>
			<CardContent>
				<form method="POST" action="?/cambiarEstado" class="form-grid" use:enhance>
					<input type="hidden" name="estado" value="RECHAZADA" />
					<div class="grid gap-2">
						<Label for="motivo-rechazo">Motivo (opcional)</Label>
						<Input id="motivo-rechazo" name="motivo" maxlength="500" />
					</div>
					<div class="form-actions">
						<Button type="submit" variant="destructive">Rechazar</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	{/if}

	{#if data.transiciones.includes('FACTURADA')}
		<Card>
			<CardHeader>
				<CardTitle><h2 class="section-title">Facturar</h2></CardTitle>
			</CardHeader>
			<CardContent>
				<form method="POST" action="?/cambiarEstado" class="form-grid form-2" use:enhance>
					<input type="hidden" name="estado" value="FACTURADA" />
					<div class="grid gap-2">
						<Label for="factura-folio">Número de factura o UUID</Label>
						<Input id="factura-folio" name="facturaFolio" required maxlength="80" />
					</div>
					<div class="grid gap-2">
						<Label for="factura-fecha">Fecha de factura</Label>
						<Input id="factura-fecha" name="fechaFactura" type="date" required value={hoy()} />
					</div>
					<div class="form-actions span-2">
						<Button type="submit">Facturar</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	{/if}

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Datos</h2></CardTitle>
		</CardHeader>
		<CardContent>
			<dl class="meta meta-3">
				<div>
					<dt>Fecha</dt>
					<dd>{formatearFecha(cotizacion.fecha)}</dd>
				</div>
				<div>
					<dt>Vencimiento</dt>
					<dd>{formatearFecha(cotizacion.vencimiento)}</dd>
				</div>
				<div>
					<dt>Correo</dt>
					<dd>{cotizacion.cliente.correo}</dd>
				</div>
				{#if cotizacion.facturaFolio}
					<div>
						<dt>Factura</dt>
						<dd>{cotizacion.facturaFolio}</dd>
					</div>
					<div>
						<dt>Fecha de factura</dt>
						<dd>{formatearFecha(cotizacion.fechaFactura)}</dd>
					</div>
				{/if}
			</dl>
			{#if cotizacion.notas}
				<p class="page-lead">{cotizacion.notas}</p>
			{/if}
		</CardContent>
	</Card>

	<Card>
		<CardHeader class="border-b">
			<CardTitle><h2 class="section-title">Conceptos</h2></CardTitle>
		</CardHeader>
		<CardContent>
			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Descripción</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cantidad</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Precio</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Subtotal</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each data.conceptos as concepto (concepto.id)}
						<TableRow>
							<TableCell class="whitespace-normal">{concepto.descripcion}</TableCell>
							<TableCell class="whitespace-normal">{concepto.cantidad}</TableCell>
							<TableCell class="whitespace-normal">{formatearDinero(concepto.precioUnitario)}</TableCell>
							<TableCell class="whitespace-normal">{formatearDinero(concepto.subtotal)}</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</CardContent>
		<div class="totals">
			<p>Subtotal: {formatearDinero(cotizacion.subtotal)}</p>
			<p>IVA 16%: {formatearDinero(cotizacion.iva)}</p>
			<p class="total-strong">Total: {formatearDinero(cotizacion.total)}</p>
		</div>
	</Card>

	<Card>
		<CardHeader class="border-b">
			<CardTitle><h2 class="section-title">Pagos</h2></CardTitle>
			{#if cotizacion.estado === 'FACTURADA'}
				<CardAction>
					<Button type="button" size="sm" onclick={abrirPago}>Registrar pago</Button>
				</CardAction>
			{/if}
		</CardHeader>
		<CardContent>
			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Fecha</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Monto</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Método</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Referencia</TableHead>
						<TableHead></TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if data.pagos.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={5}>
								No hay pagos registrados.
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
									<Button type="button" variant="destructive" size="sm" onclick={() => pedirEliminar(pago.id)}>
										Eliminar
									</Button>
								</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</CardContent>
		{@const sinAplicar = data.pagos.reduce((suma, pago) => suma + pago.monto, 0) - data.resumen.pagado}
		{#if cotizacion.estado !== 'FACTURADA'}
			<p class="page-lead">Esta cotización no genera cobranza hasta que se facture.</p>
		{/if}
		{#if sinAplicar > 0.009}
			<p class="page-lead">
				Hay {formatearDinero(sinAplicar)} cobrado que no se aplica a esta cotización. Queda como saldo a favor del cliente.
			</p>
		{/if}
		<div class="summary">
			<p>Total: <span>{formatearDinero(cotizacion.total)}</span></p>
			<p>Pagado: <span>{formatearDinero(data.resumen.pagado)}</span></p>
			<p>
				Pendiente:
				<span class={clasePendiente(data.resumen.pendiente, cotizacion.total)}>
					{formatearDinero(data.resumen.pendiente)}
				</span>
			</p>
		</div>
	</Card>

	<Card>
		<CardHeader>
			<CardTitle><h2 class="section-title">Historial</h2></CardTitle>
		</CardHeader>
		<CardContent>
			{#if data.historial.length === 0}
				<p class="page-lead">Sin cambios de estado.</p>
			{:else}
				<ol class="timeline">
					{#each data.historial as entrada (entrada.id)}
						<li>
							<p>
								{#if entrada.estadoAnterior}
									{etiquetaEstado(entrada.estadoAnterior)} → {etiquetaEstado(entrada.estadoNuevo)}
								{:else}
									Alta como {etiquetaEstado(entrada.estadoNuevo)}
								{/if}
							</p>
							<p class="muted">
								{formatearFechaHora(entrada.creadoEn)}
								{#if entrada.usuarioNombre}
									· {entrada.usuarioNombre}
								{/if}
							</p>
							{#if entrada.nota}
								<p class="muted">{entrada.nota}</p>
							{/if}
						</li>
					{/each}
				</ol>
			{/if}
		</CardContent>
	</Card>
</div>

<Dialog bind:open={showPago} onOpenChange={alCambiarPago}>
	<DialogContent class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
		<DialogHeader>
			<DialogTitle><h2 id="titulo-pago" class="section-title">Registrar pago</h2></DialogTitle>
		</DialogHeader>
		{#if form?.accion === 'registrarPago' && form?.error}
			<p class="notice notice-error">{form.error}</p>
		{/if}
		{#if showPago}
			<form
				method="POST"
				action="?/registrarPago"
				class="form-grid"
				use:enhance={() => {
					enviandoPago = true;
					return async ({ result, update }) => {
						await update();
						enviandoPago = false;
						if (result.type === 'success') showPago = false;
					};
				}}
			>
				<div class="grid gap-2">
					<Label for="pago-monto">Monto (MXN)</Label>
					<Input
						id="pago-monto"
						name="monto"
						type="number"
						min="0.01"
						step="0.01"
						inputmode="decimal"
						placeholder="0.00"
						required
					/>
				</div>
				<div class="grid gap-2">
					<Label for="pago-fecha">Fecha</Label>
					<Input id="pago-fecha" name="fecha" type="date" required value={hoy()} />
				</div>
				<div class="grid gap-2">
					<Label for="pago-metodo">Método</Label>
					<Select type="single" name="metodo" required bind:value={metodoPago}>
						<SelectTrigger id="pago-metodo" class="w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{#each METODOS_PAGO as metodo (metodo.value)}
								<SelectItem value={metodo.value} label={metodo.label}>{metodo.label}</SelectItem>
							{/each}
						</SelectContent>
					</Select>
				</div>
				<div class="grid gap-2">
					<Label for="pago-referencia">Referencia</Label>
					<Input id="pago-referencia" name="referencia" />
				</div>
				<Button type="submit" disabled={enviandoPago}>
					{enviandoPago ? 'Guardando…' : 'Guardar pago'}
				</Button>
			</form>
		{/if}
	</DialogContent>
</Dialog>

<Dialog bind:open={confirmDelete} onOpenChange={alCambiarEliminar}>
	<DialogContent class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
		<DialogHeader>
			<DialogTitle><h2 id="titulo-eliminar-pago" class="section-title">Eliminar pago</h2></DialogTitle>
		</DialogHeader>
		<p class="page-lead">Esta acción quita el pago y recalcula el saldo pendiente.</p>
		{#if form?.accion === 'eliminarPago' && form?.error}
			<p class="notice notice-error">{form.error}</p>
		{/if}
		<form
			method="POST"
			action="?/eliminarPago"
			class="form-actions"
			use:enhance={() => {
				enviandoPago = true;
				return async ({ result, update }) => {
					await update();
					enviandoPago = false;
					if (result.type === 'success') confirmDelete = false;
				};
			}}
		>
			<input type="hidden" name="pagoId" value={pagoId} />
			<Button type="button" variant="outline" onclick={() => (confirmDelete = false)}>Cancelar</Button>
			<Button type="submit" variant="destructive" disabled={enviandoPago}>
				{enviandoPago ? 'Eliminando…' : 'Eliminar pago'}
			</Button>
		</form>
	</DialogContent>
</Dialog>
