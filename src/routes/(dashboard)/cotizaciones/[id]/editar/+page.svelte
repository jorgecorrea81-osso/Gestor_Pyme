<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { calcularTotales, subtotalConcepto } from '#lib/cotizacion';
	import { formatearDinero } from '#lib/formato';

	let { data, form } = $props();

	let clienteId = $state(untrack(() => data.valores.clienteId));
	let fecha = $state(untrack(() => data.valores.fecha));
	let vencimiento = $state(untrack(() => data.valores.vencimiento ?? ''));
	let conceptos = $state(untrack(() => data.valores.conceptos.map((concepto) => ({ ...concepto }))));
	let enviando = $state(false);
	let origen = $state('');

	const totales = $derived(calcularTotales(conceptos));

	$effect(() => {
		if (form?.values) {
			origen = data.id;
			clienteId = form.values.clienteId ?? '';
			fecha = form.values.fecha || data.valores.fecha;
			vencimiento = form.values.vencimiento ?? '';
			conceptos = Array.isArray(form.values.conceptos)
				? form.values.conceptos.map((concepto) => ({ ...concepto }))
				: [];
			return;
		}
		if (origen === data.id) return;
		origen = data.id;
		clienteId = data.valores.clienteId;
		fecha = data.valores.fecha;
		vencimiento = data.valores.vencimiento ?? '';
		conceptos = data.valores.conceptos.map((concepto) => ({ ...concepto }));
	});

	function agregarConcepto() {
		conceptos = [...conceptos, { descripcion: '', cantidad: 1, precio: 0 }];
	}

	/** @param {number} indice */
	function quitarConcepto(indice) {
		conceptos = conceptos.filter((_, actual) => actual !== indice);
	}

	/** @param {string} campo */
	function errorCampo(campo) {
		return form?.errors?.[campo] ?? '';
	}
</script>

<svelte:head>
	<title>Editar {data.numero} · Cotizaciones · GestorPyme</title>
</svelte:head>

<div class="page page-narrow">
	<div>
		<a class="link back-link" href={resolve('/cotizaciones/[id]', { id: data.id })}>Volver a la cotización</a>
		<h1 class="page-title">Editar borrador</h1>
		<p class="page-lead">Número {data.numero}. No cambia al guardar.</p>
	</div>

	{#if data.clientes.length === 0}
		<p class="notice notice-warn">
			No hay clientes activos.
			<a class="link" href={resolve('/clientes')}>Registra uno</a>
			antes de cotizar.
		</p>
	{/if}

	{#if errorCampo('form')}
		<p class="notice notice-error">{errorCampo('form')}</p>
	{/if}

	<form
		method="POST"
		action="?/actualizar"
		class="page"
		use:enhance={() => {
			enviando = true;
			return async ({ update }) => {
				await update();
				enviando = false;
			};
		}}
	>
		<section class="card card-pad form-grid form-2">
			<label class="label span-2" for="cot-cliente">
				Cliente
				<select
					id="cot-cliente"
					name="clienteId"
					required
					bind:value={clienteId}
					class="control {errorCampo('clienteId') ? 'is-invalid' : ''}"
				>
					<option value="">Selecciona un cliente</option>
					{#each data.clientes as cliente (cliente.id)}
						<option value={cliente.id}>
							{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
						</option>
					{/each}
				</select>
				{#if errorCampo('clienteId')}
					<span class="field-error">{errorCampo('clienteId')}</span>
				{/if}
			</label>

			<label class="label" for="cot-fecha">
				Fecha
				<input
					id="cot-fecha"
					name="fecha"
					type="date"
					required
					bind:value={fecha}
					class="control {errorCampo('fecha') ? 'is-invalid' : ''}"
				/>
				{#if errorCampo('fecha')}
					<span class="field-error">{errorCampo('fecha')}</span>
				{/if}
			</label>

			<label class="label" for="cot-vencimiento">
				Vencimiento
				<input
					id="cot-vencimiento"
					name="vencimiento"
					type="date"
					bind:value={vencimiento}
					class="control {errorCampo('vencimiento') ? 'is-invalid' : ''}"
				/>
				{#if errorCampo('vencimiento')}
					<span class="field-error">{errorCampo('vencimiento')}</span>
				{/if}
			</label>
		</section>

		<section class="card">
			<div class="card-head">
				<h2 class="section-title">Conceptos</h2>
				<button type="button" class="btn btn-ghost btn-small" onclick={agregarConcepto}>
					Agregar concepto
				</button>
			</div>

			{#if errorCampo('conceptos')}
				<p class="notice notice-error">{errorCampo('conceptos')}</p>
			{/if}

			<div class="table-wrap">
				<table class="data">
					<thead>
						<tr>
							<th>Descripción</th>
							<th>Cantidad</th>
							<th>Precio</th>
							<th>Subtotal</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#if conceptos.length === 0}
							<tr>
								<td class="empty" colspan="5">Agrega al menos un concepto.</td>
							</tr>
						{:else}
							{#each conceptos as concepto, indice (indice)}
								<tr>
									<td>
										<input
											name="descripcion"
											required
											bind:value={concepto.descripcion}
											class="control {errorCampo(`conceptos.${indice}.descripcion`) ? 'is-invalid' : ''}"
										/>
										{#if errorCampo(`conceptos.${indice}.descripcion`)}
											<span class="field-error">{errorCampo(`conceptos.${indice}.descripcion`)}</span>
										{/if}
									</td>
									<td>
										<input
											name="cantidad"
											type="number"
											min="0.01"
											step="0.01"
											required
											bind:value={concepto.cantidad}
											class="control control-qty {errorCampo(`conceptos.${indice}.cantidad`) ? 'is-invalid' : ''}"
										/>
									</td>
									<td>
										<input
											name="precio"
											type="number"
											min="0"
											step="0.01"
											required
											bind:value={concepto.precio}
											class="control control-price {errorCampo(`conceptos.${indice}.precio`) ? 'is-invalid' : ''}"
										/>
									</td>
									<td>{formatearDinero(subtotalConcepto(concepto))}</td>
									<td>
										<button type="button" class="btn btn-danger btn-small" onclick={() => quitarConcepto(indice)}>
											Quitar
										</button>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<div class="totals">
				<p>Subtotal: {formatearDinero(totales.subtotal)}</p>
				<p>IVA 16%: {formatearDinero(totales.iva)}</p>
				<p class="total-strong">Total: {formatearDinero(totales.total)}</p>
			</div>
		</section>

		<div class="form-actions">
			<button
				type="submit"
				name="intencion"
				value="borrador"
				class="btn btn-ghost"
				disabled={enviando || data.clientes.length === 0}
			>
				Guardar borrador
			</button>
			<button
				type="submit"
				name="intencion"
				value="enviar"
				class="btn btn-primary"
				disabled={enviando || data.clientes.length === 0}
			>
				{enviando ? 'Guardando…' : 'Enviar al cliente'}
			</button>
		</div>
	</form>
</div>
