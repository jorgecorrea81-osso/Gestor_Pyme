<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { calcularTotales, subtotalConcepto } from '#lib/cotizacion';
	import { formatearDinero } from '#lib/formato';

	let { data, form } = $props();

	function hoy() {
		const ahora = new Date();
		const mes = String(ahora.getMonth() + 1).padStart(2, '0');
		const dia = String(ahora.getDate()).padStart(2, '0');
		return `${ahora.getFullYear()}-${mes}-${dia}`;
	}

	let clienteId = $state('');
	let fecha = $state(hoy());
	let vencimiento = $state('');
	let conceptos = $state([]);
	let enviando = $state(false);

	const totales = $derived(calcularTotales(conceptos));

	$effect(() => {
		if (!form?.values) return;
		clienteId = form.values.clienteId ?? '';
		fecha = form.values.fecha || hoy();
		vencimiento = form.values.vencimiento ?? '';
		conceptos = Array.isArray(form.values.conceptos) ? form.values.conceptos.map((concepto) => ({ ...concepto })) : [];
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
	<title>Nueva cotización · GestorPyme</title>
</svelte:head>

<div class="page page-narrow">
	<div>
		<a class="link back-link" href={resolve('/cotizaciones')}>Volver al listado</a>
		<h1 class="page-title">Nueva cotización</h1>
		<p class="page-lead">Número previsto: {data.numero}. Se confirma al guardar.</p>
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
		action="?/guardar"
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
