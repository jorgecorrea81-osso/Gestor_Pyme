<script>
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import {
		MAX_ARCHIVOS_CLIENTE,
		MAX_TAMANO_ARCHIVO,
		TIPOS_DOCUMENTO,
		mimePermitido,
		textoTamano
	} from '#lib/archivos-cliente';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger,
		SelectValue
	} from '#lib/components/ui/select/index.js';

	/**
	 * @type {{
	 *   archivos?: { id: string, file: File, tipo: string }[],
	 *   bloqueado?: boolean,
	 *   existentes?: number,
	 *   errorServidor?: string
	 * }}
	 */
	let {
		archivos = $bindable([]),
		bloqueado = $bindable(false),
		existentes = 0,
		errorServidor = ''
	} = $props();

	let selector = $state(/** @type {HTMLInputElement | null} */ (null));
	let entrada = $state(/** @type {HTMLInputElement | null} */ (null));
	let errorLocal = $state('');

	const cupo = $derived(MAX_ARCHIVOS_CLIENTE - existentes - archivos.length);

	$effect(() => {
		bloqueado = errorLocal !== '';
		sincronizar();
	});

	function sincronizar() {
		if (!entrada) return;
		const transferencia = new DataTransfer();
		for (const archivo of archivos) transferencia.items.add(archivo.file);
		entrada.files = transferencia.files;
	}

	/** @param {Event} evento */
	function elegir(evento) {
		const input = /** @type {HTMLInputElement} */ (evento.currentTarget);
		const elegidos = [...(input.files ?? [])];
		input.value = '';
		if (elegidos.length === 0) return;

		if (elegidos.length > cupo) {
			errorLocal = 'Solo se permiten 5 archivos en total.';
			return;
		}

		/** @type {string[]} */
		const rechazados = [];
		/** @type {{ id: string, file: File, tipo: string }[]} */
		const validos = [];
		for (const file of elegidos) {
			if (!mimePermitido(file)) {
				rechazados.push(`${file.name} no es PDF, JPG ni PNG.`);
				continue;
			}
			if (file.size > MAX_TAMANO_ARCHIVO) {
				rechazados.push(`${file.name} supera los 5 MB.`);
				continue;
			}
			if (file.size <= 0) {
				rechazados.push(`${file.name} está vacío.`);
				continue;
			}
			validos.push({ id: crypto.randomUUID(), file, tipo: '' });
		}

		if (rechazados.length > 0) {
			errorLocal = rechazados[0] ?? 'Revisa los archivos.';
			return;
		}

		errorLocal = '';
		archivos = [...archivos, ...validos];
	}

	/** @param {string} id */
	function quitar(id) {
		archivos = archivos.filter((archivo) => archivo.id !== id);
		errorLocal = '';
	}
</script>

<div class="grid gap-3">
	<input
		bind:this={entrada}
		class="sr-only"
		type="file"
		name="archivo"
		multiple
		tabindex="-1"
		aria-hidden="true"
	/>
	<input
		bind:this={selector}
		class="sr-only"
		type="file"
		accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
		multiple
		onchange={elegir}
	/>

	{#if existentes >= MAX_ARCHIVOS_CLIENTE}
		<p class="page-lead">Este cliente ya tiene 5 documentos.</p>
	{:else}
		<Button
			type="button"
			variant="outline"
			class="h-auto whitespace-normal py-2 text-left"
			disabled={cupo <= 0}
			onclick={() => {
				errorLocal = '';
				selector?.click();
			}}
		>
			<Paperclip class="size-4" />
			Adjunta Constancia de Situación Fiscal, Opinión de Cumplimiento, Comprobante de Domicilio,
			Identificación Oficial y/o Escritura Constitutiva
		</Button>
	{/if}

	{#if errorLocal || errorServidor}
		<p class="notice notice-error">{errorLocal || errorServidor}</p>
	{/if}

	{#if archivos.length > 0}
		<ul class="archivo-lista">
			{#each archivos as archivo (archivo.id)}
				<li>
					<div class="min-w-0">
						<p class="break-all">{archivo.file.name}</p>
						<p class="muted">{textoTamano(archivo.file.size)}</p>
					</div>
					<Select type="single" name="tipo" required bind:value={archivo.tipo}>
						<SelectTrigger class="w-full" aria-label="Tipo de documento">
							<SelectValue placeholder="Tipo de documento" />
						</SelectTrigger>
						<SelectContent>
							{#each TIPOS_DOCUMENTO as tipo (tipo.value)}
								<SelectItem value={tipo.value} label={tipo.label}>{tipo.label}</SelectItem>
							{/each}
						</SelectContent>
					</Select>
					<Button type="button" variant="outline" size="sm" onclick={() => quitar(archivo.id)}>
						Quitar
					</Button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.archivo-lista {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.archivo-lista li {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem;
		border: 1px solid var(--border);
		border-radius: 0.75rem;
	}
</style>
