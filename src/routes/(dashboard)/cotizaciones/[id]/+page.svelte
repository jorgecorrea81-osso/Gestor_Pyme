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

	let { data, form } = $props();

	let showPago = $state(false);
	let confirmDelete = $state(false);
	let pagoId = $state('');
	let enviandoPago = $state(false);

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
				<span class={claseEstado(cotizacion.estado)}>{etiquetaEstado(cotizacion.estado)}</span>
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
		{#if cotizacion.estado === 'BORRADOR' || data.transiciones.length > 0}
			<div class="actions">
				{#if cotizacion.estado === 'BORRADOR'}
					<a class="btn btn-ghost" href={resolve('/cotizaciones/[id]/editar', { id: cotizacion.id })}>
						Editar borrador
					</a>
				{/if}
				{#each data.transiciones as destino (destino)}
					<form method="POST" action="?/cambiarEstado" use:enhance>
						<input type="hidden" name="estado" value={destino} />
						<button type="submit" class={destino === 'RECHAZADA' ? 'btn btn-danger' : 'btn btn-primary'}>
							{ETIQUETAS_TRANSICION[destino]}
						</button>
					</form>
				{/each}
			</div>
		{/if}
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

	<section class="card card-pad">
		<h2 class="section-title">Datos</h2>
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
		</dl>
		{#if cotizacion.notas}
			<p class="page-lead">{cotizacion.notas}</p>
		{/if}
	</section>

	<section class="card">
		<div class="card-head">
			<h2 class="section-title">Conceptos</h2>
		</div>
		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th>Descripción</th>
						<th>Cantidad</th>
						<th>Precio</th>
						<th>Subtotal</th>
					</tr>
				</thead>
				<tbody>
					{#each data.conceptos as concepto (concepto.id)}
						<tr>
							<td>{concepto.descripcion}</td>
							<td>{concepto.cantidad}</td>
							<td>{formatearDinero(concepto.precioUnitario)}</td>
							<td>{formatearDinero(concepto.subtotal)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<div class="totals">
			<p>Subtotal: {formatearDinero(cotizacion.subtotal)}</p>
			<p>IVA 16%: {formatearDinero(cotizacion.iva)}</p>
			<p class="total-strong">Total: {formatearDinero(cotizacion.total)}</p>
		</div>
	</section>

	<section class="card">
		<div class="card-head">
			<h2 class="section-title">Pagos</h2>
			{#if cotizacion.estado !== 'PAGADA' && cotizacion.estado !== 'RECHAZADA'}
				<button type="button" class="btn btn-primary" onclick={() => (showPago = true)}>Registrar pago</button>
			{/if}
		</div>
		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th>Fecha</th>
						<th>Monto</th>
						<th>Método</th>
						<th>Referencia</th>
						{#if cotizacion.estado !== 'PAGADA'}
							<th></th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#if data.pagos.length === 0}
						<tr>
							<td class="empty" colspan={cotizacion.estado === 'PAGADA' ? 4 : 5}>No hay pagos registrados.</td>
						</tr>
					{:else}
						{#each data.pagos as pago (pago.id)}
							<tr>
								<td>{formatearFecha(pago.fecha)}</td>
								<td>{formatearDinero(pago.monto)}</td>
								<td>{etiquetaMetodo(pago.metodo)}</td>
								<td>{pago.referencia || '—'}</td>
								{#if cotizacion.estado !== 'PAGADA'}
									<td>
										<button type="button" class="btn btn-danger btn-small" onclick={() => pedirEliminar(pago.id)}>
											Eliminar
										</button>
									</td>
								{/if}
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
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
	</section>

	<section class="card card-pad">
		<h2 class="section-title">Historial</h2>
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
						<p class="muted">{formatearFechaHora(entrada.creadoEn)}</p>
						{#if entrada.nota}
							<p class="muted">{entrada.nota}</p>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</div>

{#if showPago}
	<div class="modal-root">
		<button type="button" class="modal-dismiss" aria-label="Cerrar" onclick={() => (showPago = false)}></button>
		<div class="modal" role="dialog" aria-modal="true">
			<div class="modal-head">
				<h2 class="section-title">Registrar pago</h2>
				<button type="button" class="btn btn-ghost btn-small" onclick={() => (showPago = false)}>Cerrar</button>
			</div>
			{#if form?.accion === 'registrarPago' && form?.error}
				<p class="notice notice-error">{form.error}</p>
			{/if}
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
				<label class="label" for="pago-monto">
					Monto (MXN)
					<input
						id="pago-monto"
						name="monto"
						type="number"
						min="0.01"
						step="0.01"
						inputmode="decimal"
						placeholder="0.00"
						required
						class="control"
					/>
				</label>
				<label class="label" for="pago-fecha">
					Fecha
					<input id="pago-fecha" name="fecha" type="date" required value={hoy()} class="control" />
				</label>
				<label class="label" for="pago-metodo">
					Método
					<select id="pago-metodo" name="metodo" required class="control">
						{#each METODOS_PAGO as metodo (metodo.value)}
							<option value={metodo.value}>{metodo.label}</option>
						{/each}
					</select>
				</label>
				<label class="label" for="pago-referencia">
					Referencia
					<input id="pago-referencia" name="referencia" class="control" />
				</label>
				<button type="submit" class="btn btn-primary" disabled={enviandoPago}>
					{enviandoPago ? 'Guardando…' : 'Guardar pago'}
				</button>
			</form>
		</div>
	</div>
{/if}

{#if confirmDelete}
	<div class="modal-root modal-front">
		<button type="button" class="modal-dismiss" aria-label="Cerrar" onclick={() => (confirmDelete = false)}></button>
		<div class="modal" role="dialog" aria-modal="true">
			<h2 class="section-title">Eliminar pago</h2>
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
				<button type="button" class="btn btn-ghost" onclick={() => (confirmDelete = false)}>Cancelar</button>
				<button type="submit" class="btn btn-danger" disabled={enviandoPago}>
					{enviandoPago ? 'Eliminando…' : 'Eliminar pago'}
				</button>
			</form>
		</div>
	</div>
{/if}
