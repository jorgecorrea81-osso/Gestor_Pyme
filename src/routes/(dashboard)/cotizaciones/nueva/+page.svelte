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

<div class="mx-auto flex max-w-4xl flex-col gap-4">
	<div>
		<a class="text-sm text-indigo-700 hover:underline" href={resolve('/cotizaciones')}>Volver al listado</a>
		<h1 class="mt-2 text-2xl font-semibold">Nueva cotización</h1>
		<p class="mt-1 text-sm text-slate-600">Número previsto: {data.numero}. Se confirma al guardar.</p>
	</div>

	{#if data.clientes.length === 0}
		<p class="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
			No hay clientes activos.
			<a class="font-medium underline" href={resolve('/clientes')}>Registra uno</a>
			antes de cotizar.
		</p>
	{/if}

	{#if errorCampo('form')}
		<p class="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{errorCampo('form')}</p>
	{/if}

	<form
		method="POST"
		action="?/guardar"
		class="flex flex-col gap-4"
		use:enhance={() => {
			enviando = true;
			return async ({ update }) => {
				await update();
				enviando = false;
			};
		}}
	>
		<section class="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
			<label class="grid gap-1 text-sm font-medium sm:col-span-2" for="cot-cliente">
				Cliente
				<select
					id="cot-cliente"
					name="clienteId"
					required
					bind:value={clienteId}
					class="rounded-md border px-3 py-2 font-normal {errorCampo('clienteId')
						? 'border-red-400'
						: 'border-slate-300'}"
				>
					<option value="">Selecciona un cliente</option>
					{#each data.clientes as cliente (cliente.id)}
						<option value={cliente.id}>
							{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
						</option>
					{/each}
				</select>
				{#if errorCampo('clienteId')}
					<span class="font-normal text-red-600">{errorCampo('clienteId')}</span>
				{/if}
			</label>

			<label class="grid gap-1 text-sm font-medium" for="cot-fecha">
				Fecha
				<input
					id="cot-fecha"
					name="fecha"
					type="date"
					required
					bind:value={fecha}
					class="rounded-md border px-3 py-2 font-normal {errorCampo('fecha')
						? 'border-red-400'
						: 'border-slate-300'}"
				/>
				{#if errorCampo('fecha')}
					<span class="font-normal text-red-600">{errorCampo('fecha')}</span>
				{/if}
			</label>

			<label class="grid gap-1 text-sm font-medium" for="cot-vencimiento">
				Vencimiento
				<input
					id="cot-vencimiento"
					name="vencimiento"
					type="date"
					bind:value={vencimiento}
					class="rounded-md border px-3 py-2 font-normal {errorCampo('vencimiento')
						? 'border-red-400'
						: 'border-slate-300'}"
				/>
				{#if errorCampo('vencimiento')}
					<span class="font-normal text-red-600">{errorCampo('vencimiento')}</span>
				{/if}
			</label>
		</section>

		<section class="rounded-xl border border-slate-200 bg-white shadow-sm">
			<div class="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
				<h2 class="text-base font-semibold">Conceptos</h2>
				<button
					type="button"
					class="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
					onclick={agregarConcepto}
				>
					Agregar concepto
				</button>
			</div>

			{#if errorCampo('conceptos')}
				<p class="px-5 pt-4 text-sm text-red-600">{errorCampo('conceptos')}</p>
			{/if}

			<div class="overflow-x-auto">
				<table class="min-w-full text-left text-sm">
					<thead class="text-xs tracking-wide text-slate-500 uppercase">
						<tr>
							<th class="px-4 py-3 font-medium">Descripción</th>
							<th class="px-4 py-3 font-medium">Cantidad</th>
							<th class="px-4 py-3 font-medium">Precio</th>
							<th class="px-4 py-3 font-medium">Subtotal</th>
							<th class="px-4 py-3 font-medium"></th>
						</tr>
					</thead>
					<tbody>
						{#if conceptos.length === 0}
							<tr>
								<td class="px-4 py-6 text-slate-500" colspan="5">Agrega al menos un concepto.</td>
							</tr>
						{:else}
							{#each conceptos as concepto, indice (indice)}
								<tr class="border-t border-slate-100">
									<td class="px-4 py-3">
										<input
											name="descripcion"
											required
											bind:value={concepto.descripcion}
											class="w-full min-w-48 rounded-md border px-3 py-2 {errorCampo(
												`conceptos.${indice}.descripcion`
											)
												? 'border-red-400'
												: 'border-slate-300'}"
										/>
										{#if errorCampo(`conceptos.${indice}.descripcion`)}
											<span class="mt-1 block text-xs text-red-600">
												{errorCampo(`conceptos.${indice}.descripcion`)}
											</span>
										{/if}
									</td>
									<td class="px-4 py-3">
										<input
											name="cantidad"
											type="number"
											min="0.01"
											step="0.01"
											required
											bind:value={concepto.cantidad}
											class="w-28 rounded-md border px-3 py-2 {errorCampo(`conceptos.${indice}.cantidad`)
												? 'border-red-400'
												: 'border-slate-300'}"
										/>
									</td>
									<td class="px-4 py-3">
										<input
											name="precio"
											type="number"
											min="0"
											step="0.01"
											required
											bind:value={concepto.precio}
											class="w-32 rounded-md border px-3 py-2 {errorCampo(`conceptos.${indice}.precio`)
												? 'border-red-400'
												: 'border-slate-300'}"
										/>
									</td>
									<td class="px-4 py-3 whitespace-nowrap">{formatearDinero(subtotalConcepto(concepto))}</td>
									<td class="px-4 py-3">
										<button
											type="button"
											class="text-sm text-red-700 hover:underline"
											onclick={() => quitarConcepto(indice)}
										>
											Quitar
										</button>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<div class="grid justify-end gap-1 border-t border-slate-200 px-5 py-4 text-sm">
				<p class="text-slate-600">Subtotal: {formatearDinero(totales.subtotal)}</p>
				<p class="text-slate-600">IVA 16%: {formatearDinero(totales.iva)}</p>
				<p class="text-lg font-semibold">Total: {formatearDinero(totales.total)}</p>
			</div>
		</section>

		<div class="flex flex-wrap justify-end gap-2">
			<button
				type="submit"
				name="intencion"
				value="borrador"
				class="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
				disabled={enviando || data.clientes.length === 0}
			>
				Guardar borrador
			</button>
			<button
				type="submit"
				name="intencion"
				value="enviar"
				class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
				disabled={enviando || data.clientes.length === 0}
			>
				{enviando ? 'Guardando…' : 'Enviar al cliente'}
			</button>
		</div>
	</form>
</div>
