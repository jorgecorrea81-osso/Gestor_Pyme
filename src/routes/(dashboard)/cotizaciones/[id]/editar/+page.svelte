<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { calcularTotales, subtotalConcepto } from '#lib/cotizacion';
	import { formatearDinero } from '#lib/formato';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardAction, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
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
		<h1 class="page-title">{data.estado === 'RECHAZADA' ? 'Editar cotización' : 'Editar borrador'}</h1>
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
		<Card>
			<CardContent class="form-grid form-2">
			<div class="grid gap-2 span-2">
				<Label for="cot-cliente">Cliente</Label>
				<Select type="single" name="clienteId" required bind:value={clienteId}>
					<SelectTrigger
						id="cot-cliente"
						class="w-full"
						aria-invalid={errorCampo('clienteId') ? true : undefined}
					>
						<SelectValue placeholder="Selecciona un cliente" />
					</SelectTrigger>
					<SelectContent>
						{#each data.clientes as cliente (cliente.id)}
							<SelectItem
								value={cliente.id}
								label="{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}"
							>
								{cliente.nombre}{cliente.empresa ? ` · ${cliente.empresa}` : ''}
							</SelectItem>
						{/each}
					</SelectContent>
				</Select>
				{#if errorCampo('clienteId')}
					<span class="field-error">{errorCampo('clienteId')}</span>
				{/if}
			</div>

			<div class="grid gap-2">
				<Label for="cot-fecha">Fecha</Label>
				<Input
					id="cot-fecha"
					name="fecha"
					type="date"
					required
					bind:value={fecha}
					aria-invalid={errorCampo('fecha') ? true : undefined}
				/>
				{#if errorCampo('fecha')}
					<span class="field-error">{errorCampo('fecha')}</span>
				{/if}
			</div>

			<div class="grid gap-2">
				<Label for="cot-vencimiento">Vencimiento</Label>
				<Input
					id="cot-vencimiento"
					name="vencimiento"
					type="date"
					bind:value={vencimiento}
					aria-invalid={errorCampo('vencimiento') ? true : undefined}
				/>
				{#if errorCampo('vencimiento')}
					<span class="field-error">{errorCampo('vencimiento')}</span>
				{/if}
			</div>
			</CardContent>
		</Card>

		<Card>
			<CardHeader class="border-b">
				<CardTitle><h2 class="section-title">Conceptos</h2></CardTitle>
				<CardAction>
					<Button type="button" variant="outline" size="sm" onclick={agregarConcepto}>
						Agregar concepto
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent>
			{#if errorCampo('conceptos')}
				<p class="notice notice-error">{errorCampo('conceptos')}</p>
			{/if}

			<Table class="min-w-[40rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Descripción</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Cantidad</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Precio</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Subtotal</TableHead>
						<TableHead></TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if conceptos.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={5}>Agrega al menos un concepto.</TableCell>
						</TableRow>
					{:else}
						{#each conceptos as concepto, indice (indice)}
							<TableRow>
								<TableCell class="whitespace-normal">
									<Input
										name="descripcion"
										required
										bind:value={concepto.descripcion}
										aria-invalid={errorCampo(`conceptos.${indice}.descripcion`) ? true : undefined}
									/>
									{#if errorCampo(`conceptos.${indice}.descripcion`)}
										<span class="field-error">{errorCampo(`conceptos.${indice}.descripcion`)}</span>
									{/if}
								</TableCell>
								<TableCell class="whitespace-normal">
									<Input
										name="cantidad"
										type="number"
										min="0.01"
										step="0.01"
										required
										bind:value={concepto.cantidad}
										class="w-28"
										aria-invalid={errorCampo(`conceptos.${indice}.cantidad`) ? true : undefined}
									/>
								</TableCell>
								<TableCell class="whitespace-normal">
									<Input
										name="precio"
										type="number"
										min="0"
										step="0.01"
										required
										bind:value={concepto.precio}
										class="w-32"
										aria-invalid={errorCampo(`conceptos.${indice}.precio`) ? true : undefined}
									/>
								</TableCell>
								<TableCell class="whitespace-normal">{formatearDinero(subtotalConcepto(concepto))}</TableCell>
								<TableCell class="whitespace-normal">
									<Button type="button" variant="destructive" size="sm" onclick={() => quitarConcepto(indice)}>
										Quitar
									</Button>
								</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
			</CardContent>

			<div class="totals">
				<p>Subtotal: {formatearDinero(totales.subtotal)}</p>
				<p>IVA 16%: {formatearDinero(totales.iva)}</p>
				<p class="total-strong">Total: {formatearDinero(totales.total)}</p>
			</div>
		</Card>

		<div class="form-actions">
			<Button
				type="submit"
				name="intencion"
				value="borrador"
				variant="outline"
				disabled={enviando || data.clientes.length === 0}
			>
				{data.estado === 'RECHAZADA' ? 'Guardar cambios' : 'Guardar borrador'}
			</Button>
			<Button
				type="submit"
				name="intencion"
				value="enviar"
				disabled={enviando || data.clientes.length === 0}
			>
				{enviando ? 'Guardando…' : 'Enviar al cliente'}
			</Button>
		</div>
	</form>
</div>
