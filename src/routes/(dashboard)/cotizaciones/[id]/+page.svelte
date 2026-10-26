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
		if (pendiente <= 0) return 'text-green-700';
		if (pendiente < total) return 'text-yellow-700';
		return 'text-red-700';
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

<div class="mx-auto flex max-w-6xl flex-col gap-5">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<a class="text-sm text-indigo-700 hover:underline" href={resolve('/cotizaciones')}>Volver al listado</a>
			<div class="mt-2 flex flex-wrap items-center gap-3">
				<h1 class="text-2xl font-semibold">{cotizacion.numero}</h1>
				<span class="rounded-full px-2.5 py-0.5 text-xs font-medium {claseEstado(cotizacion.estado)}">
					{etiquetaEstado(cotizacion.estado)}
				</span>
			</div>
			<p class="mt-1 text-sm text-slate-600">
				<a class="text-indigo-700 hover:underline" href={resolve('/clientes/[id]', { id: cotizacion.cliente.id })}>
					{cotizacion.cliente.nombre}
				</a>
				{#if cotizacion.cliente.empresa}
					· {cotizacion.cliente.empresa}
				{/if}
			</p>
		</div>
		{#if data.transiciones.length > 0}
			<div class="flex flex-wrap gap-2">
				{#each data.transiciones as destino (destino)}
					<form method="POST" action="?/cambiarEstado" use:enhance>
						<input type="hidden" name="estado" value={destino} />
						<button
							type="submit"
							class="rounded-md px-3 py-2 text-sm font-medium {destino === 'RECHAZADA'
								? 'border border-red-300 text-red-700 hover:bg-red-50'
								: 'bg-slate-900 text-white hover:bg-slate-700'}"
						>
							{ETIQUETAS_TRANSICION[destino]}
						</button>
					</form>
				{/each}
			</div>
		{/if}
	</div>

	{#if form?.error}
		<p class="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
			{form.aviso ??
				(form.accion === 'registrarPago'
					? `Pago registrado. Saldo pendiente: ${formatearDinero(form.saldoPendiente)}`
					: form.accion === 'eliminarPago'
						? `Pago eliminado. Saldo pendiente: ${formatearDinero(form.saldoPendiente)}`
						: 'Estado actualizado.')}
		</p>
	{/if}
	{#if avisoUrl === 'correo'}
		<p class="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
			La cotización quedó enviada, pero el correo no se pudo entregar.
		</p>
	{/if}

	<section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
		<h2 class="text-base font-semibold">Datos</h2>
		<dl class="mt-4 grid gap-4 text-sm sm:grid-cols-3">
			<div>
				<dt class="text-slate-500">Fecha</dt>
				<dd class="mt-0.5 font-medium">{formatearFecha(cotizacion.fecha)}</dd>
			</div>
			<div>
				<dt class="text-slate-500">Vencimiento</dt>
				<dd class="mt-0.5 font-medium">{formatearFecha(cotizacion.vencimiento)}</dd>
			</div>
			<div>
				<dt class="text-slate-500">Correo</dt>
				<dd class="mt-0.5 font-medium">{cotizacion.cliente.correo}</dd>
			</div>
		</dl>
		{#if cotizacion.notas}
			<p class="mt-4 text-sm whitespace-pre-wrap text-slate-700">{cotizacion.notas}</p>
		{/if}
	</section>

	<section class="rounded-xl border border-slate-200 bg-white shadow-sm">
		<div class="border-b border-slate-200 px-5 py-4">
			<h2 class="text-base font-semibold">Conceptos</h2>
		</div>
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Descripción</th>
						<th class="px-4 py-3 font-medium">Cantidad</th>
						<th class="px-4 py-3 font-medium">Precio</th>
						<th class="px-4 py-3 font-medium">Subtotal</th>
					</tr>
				</thead>
				<tbody>
					{#each data.conceptos as concepto (concepto.id)}
						<tr class="border-t border-slate-100">
							<td class="px-4 py-3">{concepto.descripcion}</td>
							<td class="px-4 py-3">{concepto.cantidad}</td>
							<td class="px-4 py-3">{formatearDinero(concepto.precioUnitario)}</td>
							<td class="px-4 py-3">{formatearDinero(concepto.subtotal)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<div class="grid justify-end gap-1 border-t border-slate-200 px-5 py-4 text-sm">
			<p class="text-slate-600">Subtotal: {formatearDinero(cotizacion.subtotal)}</p>
			<p class="text-slate-600">IVA 16%: {formatearDinero(cotizacion.iva)}</p>
			<p class="text-lg font-semibold">Total: {formatearDinero(cotizacion.total)}</p>
		</div>
	</section>

	<section class="rounded-xl border border-slate-200 bg-white shadow-sm">
		<div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
			<h2 class="text-base font-semibold">Pagos</h2>
			{#if cotizacion.estado !== 'PAGADA' && cotizacion.estado !== 'RECHAZADA'}
				<button
					type="button"
					class="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
					onclick={() => (showPago = true)}
				>
					Registrar pago
				</button>
			{/if}
		</div>
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Fecha</th>
						<th class="px-4 py-3 font-medium">Monto</th>
						<th class="px-4 py-3 font-medium">Método</th>
						<th class="px-4 py-3 font-medium">Referencia</th>
						{#if cotizacion.estado !== 'PAGADA'}
							<th class="px-4 py-3 font-medium"></th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#if data.pagos.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan={cotizacion.estado === 'PAGADA' ? 4 : 5}>
								No hay pagos registrados.
							</td>
						</tr>
					{:else}
						{#each data.pagos as pago (pago.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(pago.fecha)}</td>
								<td class="px-4 py-3">{formatearDinero(pago.monto)}</td>
								<td class="px-4 py-3">{etiquetaMetodo(pago.metodo)}</td>
								<td class="px-4 py-3">{pago.referencia || '—'}</td>
								{#if cotizacion.estado !== 'PAGADA'}
									<td class="px-4 py-3">
										<button
											type="button"
											class="text-sm font-medium text-red-700 hover:underline"
											onclick={() => pedirEliminar(pago.id)}
										>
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
		<div class="flex flex-wrap gap-6 border-t border-slate-200 px-5 py-4 text-sm">
			<p>Total: <span class="font-semibold">{formatearDinero(cotizacion.total)}</span></p>
			<p>Pagado: <span class="font-semibold">{formatearDinero(data.resumen.pagado)}</span></p>
			<p>
				Pendiente:
				<span class="font-semibold {clasePendiente(data.resumen.pendiente, cotizacion.total)}">
					{formatearDinero(data.resumen.pendiente)}
				</span>
			</p>
		</div>
	</section>

	<section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
		<h2 class="text-base font-semibold">Historial</h2>
		{#if data.historial.length === 0}
			<p class="mt-3 text-sm text-slate-500">Sin cambios de estado.</p>
		{:else}
			<ol class="mt-4 grid gap-3">
				{#each data.historial as entrada (entrada.id)}
					<li class="border-l-2 border-indigo-200 pl-4">
						<p class="text-sm font-medium">
							{#if entrada.estadoAnterior}
								{etiquetaEstado(entrada.estadoAnterior)} → {etiquetaEstado(entrada.estadoNuevo)}
							{:else}
								Alta como {etiquetaEstado(entrada.estadoNuevo)}
							{/if}
						</p>
						<p class="text-xs text-slate-500">{formatearFechaHora(entrada.creadoEn)}</p>
						{#if entrada.nota}
							<p class="mt-1 text-sm text-slate-600">{entrada.nota}</p>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</div>

{#if showPago}
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
		<button type="button" class="absolute inset-0 cursor-default" aria-label="Cerrar" onclick={() => (showPago = false)}></button>
		<div class="relative z-10 w-full max-w-md rounded-xl bg-white p-5 shadow-xl" role="dialog" aria-modal="true">
			<div class="mb-4 flex items-start justify-between gap-3">
				<h2 class="text-lg font-semibold">Registrar pago</h2>
				<button type="button" class="text-sm text-slate-500" onclick={() => (showPago = false)}>Cerrar</button>
			</div>
			{#if form?.accion === 'registrarPago' && form?.error}
				<p class="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{form.error}</p>
			{/if}
			<form
				method="POST"
				action="?/registrarPago"
				class="grid gap-3"
				use:enhance={() => {
					enviandoPago = true;
					return async ({ result, update }) => {
						await update();
						enviandoPago = false;
						if (result.type === 'success') showPago = false;
					};
				}}
			>
				<label class="grid gap-1 text-sm font-medium" for="pago-monto">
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
						class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					/>
				</label>
				<label class="grid gap-1 text-sm font-medium" for="pago-fecha">
					Fecha
					<input id="pago-fecha" name="fecha" type="date" required value={hoy()} class="rounded-md border border-slate-300 px-3 py-2 font-normal" />
				</label>
				<label class="grid gap-1 text-sm font-medium" for="pago-metodo">
					Método
					<select id="pago-metodo" name="metodo" required class="rounded-md border border-slate-300 px-3 py-2 font-normal">
						{#each METODOS_PAGO as metodo (metodo.value)}
							<option value={metodo.value}>{metodo.label}</option>
						{/each}
					</select>
				</label>
				<label class="grid gap-1 text-sm font-medium" for="pago-referencia">
					Referencia
					<input id="pago-referencia" name="referencia" class="rounded-md border border-slate-300 px-3 py-2 font-normal" />
				</label>
				<button
					type="submit"
					class="mt-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
					disabled={enviandoPago}
				>
					{enviandoPago ? 'Guardando…' : 'Guardar pago'}
				</button>
			</form>
		</div>
	</div>
{/if}

{#if confirmDelete}
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
		<button
			type="button"
			class="absolute inset-0 cursor-default"
			aria-label="Cerrar"
			onclick={() => (confirmDelete = false)}
		></button>
		<div class="relative z-10 w-full max-w-md rounded-xl bg-white p-5 shadow-xl" role="dialog" aria-modal="true">
			<h2 class="text-lg font-semibold">Eliminar pago</h2>
			<p class="mt-2 text-sm text-slate-600">Esta acción quita el pago y recalcula el saldo pendiente.</p>
			{#if form?.accion === 'eliminarPago' && form?.error}
				<p class="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{form.error}</p>
			{/if}
			<form
				method="POST"
				action="?/eliminarPago"
				class="mt-4 flex justify-end gap-2"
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
				<button
					type="button"
					class="rounded-md border border-slate-300 px-4 py-2 text-sm"
					onclick={() => (confirmDelete = false)}
				>
					Cancelar
				</button>
				<button
					type="submit"
					class="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-60"
					disabled={enviandoPago}
				>
					{enviandoPago ? 'Eliminando…' : 'Eliminar pago'}
				</button>
			</form>
		</div>
	</div>
{/if}
