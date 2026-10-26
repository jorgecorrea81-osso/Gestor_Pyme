<script>
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { formatearFecha } from '#lib/formato';

	let { data, form } = $props();

	const POR_PAGINA = 20;

	let showModal = $state(false);
	let modo = $state('crear');
	let enviando = $state(false);
	let busqueda = $state('');
	let pagina = $state(1);

	const vacio = () => ({
		id: '',
		nombre: '',
		empresa: '',
		rfc: '',
		correo: '',
		telefono: '',
		direccion: '',
		notas: ''
	});

	let borrador = $state(vacio());

	const filtrados = $derived.by(() => {
		const consulta = busqueda.trim().toLowerCase();
		if (!consulta) return data.clientes;
		return data.clientes.filter((cliente) =>
			[cliente.nombre, cliente.rfc, cliente.empresa].some((valor) =>
				(valor ?? '').toLowerCase().includes(consulta)
			)
		);
	});

	const totalPaginas = $derived(Math.max(1, Math.ceil(filtrados.length / POR_PAGINA)));
	const paginaSegura = $derived(Math.min(pagina, totalPaginas));
	const visibles = $derived(
		filtrados.slice((paginaSegura - 1) * POR_PAGINA, paginaSegura * POR_PAGINA)
	);
	const desde = $derived(filtrados.length === 0 ? 0 : (paginaSegura - 1) * POR_PAGINA + 1);
	const hasta = $derived(Math.min(paginaSegura * POR_PAGINA, filtrados.length));

	$effect(() => {
		if (!form?.errors || (form.accion !== 'crear' && form.accion !== 'editar')) return;
		modo = form.accion;
		borrador = { ...vacio(), ...form.values };
		showModal = true;
	});

	function abrirCrear() {
		modo = 'crear';
		borrador = vacio();
		showModal = true;
	}

	/** @param {(typeof data.clientes)[number]} cliente */
	function abrirEditar(cliente) {
		if (!cliente.activo) return;
		modo = 'editar';
		borrador = {
			id: cliente.id,
			nombre: cliente.nombre,
			empresa: cliente.empresa ?? '',
			rfc: cliente.rfc ?? '',
			correo: cliente.correo,
			telefono: cliente.telefono ?? '',
			direccion: cliente.direccion ?? '',
			notas: cliente.notas ?? ''
		};
		showModal = true;
	}

	function cerrarModal() {
		if (enviando) return;
		showModal = false;
	}

	/** @param {string} campo */
	function errorCampo(campo) {
		if (!form?.errors || form.accion !== modo) return '';
		return form.errors[campo] ?? '';
	}
</script>

<svelte:head>
	<title>Clientes · GestorPyme</title>
</svelte:head>

<div class="mx-auto flex max-w-6xl flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold">Clientes</h1>
			<p class="mt-1 text-sm text-slate-600">Clientes activos del despacho.</p>
		</div>
		<button
			type="button"
			class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
			onclick={abrirCrear}
		>
			Nuevo cliente
		</button>
	</div>

	{#if form?.flash}
		<p class="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
			{form.flash}
		</p>
	{/if}

	<div class="rounded-xl border border-slate-200 bg-white shadow-sm">
		<div class="border-b border-slate-200 px-4 py-3">
			<label class="block text-sm font-medium text-slate-700" for="buscar-cliente">
				Buscar
				<input
					id="buscar-cliente"
					class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
					placeholder="Nombre, RFC o empresa"
					value={busqueda}
					oninput={(event) => {
						busqueda = event.currentTarget.value;
						pagina = 1;
					}}
				/>
			</label>
		</div>

		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Nombre</th>
						<th class="px-4 py-3 font-medium">Empresa</th>
						<th class="px-4 py-3 font-medium">RFC</th>
						<th class="px-4 py-3 font-medium">Correo</th>
						<th class="px-4 py-3 font-medium">Teléfono</th>
						<th class="px-4 py-3 font-medium">Fecha de alta</th>
						<th class="px-4 py-3 font-medium">Acciones</th>
					</tr>
				</thead>
				<tbody>
					{#if visibles.length === 0}
						<tr>
							<td class="px-4 py-8 text-slate-500" colspan="7">
								{data.clientes.length === 0
									? 'Todavía no hay clientes activos.'
									: 'Ningún cliente coincide con la búsqueda.'}
							</td>
						</tr>
					{:else}
						{#each visibles as cliente (cliente.id)}
							<tr class="border-t border-slate-100">
								<td class="px-4 py-3 font-medium">
									<a class="text-indigo-700 hover:underline" href={resolve('/clientes/[id]', { id: cliente.id })}>
										{cliente.nombre}
									</a>
								</td>
								<td class="px-4 py-3">{cliente.empresa || '—'}</td>
								<td class="px-4 py-3">{cliente.rfc || '—'}</td>
								<td class="px-4 py-3">{cliente.correo}</td>
								<td class="px-4 py-3">{cliente.telefono || '—'}</td>
								<td class="px-4 py-3 whitespace-nowrap">{formatearFecha(cliente.creadoEn)}</td>
								<td class="px-4 py-3">
									<div class="flex gap-2">
										<a
											class="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
											href={resolve('/clientes/[id]', { id: cliente.id })}
										>
											Ver
										</a>
										<button
											type="button"
											class="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
											disabled={!cliente.activo}
											onclick={() => abrirEditar(cliente)}
										>
											Editar
										</button>
									</div>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>

		{#if filtrados.length > 0}
			<div class="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
				<p class="text-slate-500">{desde}–{hasta} de {filtrados.length}</p>
				<div class="flex items-center gap-2">
					<button
						type="button"
						class="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
						disabled={paginaSegura <= 1}
						onclick={() => (pagina = paginaSegura - 1)}
					>
						Anterior
					</button>
					<span class="text-slate-600">Página {paginaSegura} de {totalPaginas}</span>
					<button
						type="button"
						class="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
						disabled={paginaSegura >= totalPaginas}
						onclick={() => (pagina = paginaSegura + 1)}
					>
						Siguiente
					</button>
				</div>
			</div>
		{/if}
	</div>
</div>

{#if showModal}
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
		<button
			type="button"
			class="absolute inset-0 cursor-default"
			aria-label="Cerrar"
			onclick={cerrarModal}
		></button>
		<div
			class="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
			role="dialog"
			aria-modal="true"
			aria-labelledby="titulo-cliente"
		>
			<div class="mb-4 flex items-start justify-between gap-3">
				<h2 id="titulo-cliente" class="text-lg font-semibold">
					{modo === 'editar' ? 'Editar cliente' : 'Nuevo cliente'}
				</h2>
				<button type="button" class="text-sm text-slate-500 hover:text-slate-800" onclick={cerrarModal}>
					Cerrar
				</button>
			</div>

			{#if errorCampo('form')}
				<p class="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{errorCampo('form')}</p>
			{/if}

			<form
				method="POST"
				action={modo === 'editar' ? '?/editar' : '?/crear'}
				class="grid gap-3"
				use:enhance={() => {
					enviando = true;
					return async ({ result, update }) => {
						await update();
						enviando = false;
						if (result.type === 'success') {
							await invalidate('app:clientes');
							showModal = false;
							borrador = vacio();
						}
					};
				}}
			>
				{#if modo === 'editar'}
					<input type="hidden" name="id" value={borrador.id} />
				{/if}

				<label class="grid gap-1 text-sm font-medium" for="cliente-nombre">
					Nombre
					<input
						id="cliente-nombre"
						name="nombre"
						required
						bind:value={borrador.nombre}
						class="rounded-md border px-3 py-2 font-normal {errorCampo('nombre')
							? 'border-red-400'
							: 'border-slate-300'}"
					/>
					{#if errorCampo('nombre')}
						<span class="font-normal text-red-600">{errorCampo('nombre')}</span>
					{/if}
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-empresa">
					Empresa
					<input
						id="cliente-empresa"
						name="empresa"
						bind:value={borrador.empresa}
						class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					/>
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-rfc">
					RFC
					<input
						id="cliente-rfc"
						name="rfc"
						maxlength="13"
						bind:value={borrador.rfc}
						class="rounded-md border px-3 py-2 font-normal uppercase {errorCampo('rfc')
							? 'border-red-400'
							: 'border-slate-300'}"
					/>
					{#if errorCampo('rfc')}
						<span class="font-normal text-red-600">{errorCampo('rfc')}</span>
					{/if}
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-correo">
					Correo
					<input
						id="cliente-correo"
						name="correo"
						type="email"
						required
						bind:value={borrador.correo}
						class="rounded-md border px-3 py-2 font-normal {errorCampo('correo')
							? 'border-red-400'
							: 'border-slate-300'}"
					/>
					{#if errorCampo('correo')}
						<span class="font-normal text-red-600">{errorCampo('correo')}</span>
					{/if}
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-telefono">
					Teléfono
					<input
						id="cliente-telefono"
						name="telefono"
						bind:value={borrador.telefono}
						class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					/>
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-direccion">
					Dirección
					<input
						id="cliente-direccion"
						name="direccion"
						bind:value={borrador.direccion}
						class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					/>
				</label>

				<label class="grid gap-1 text-sm font-medium" for="cliente-notas">
					Notas
					<textarea
						id="cliente-notas"
						name="notas"
						rows="3"
						bind:value={borrador.notas}
						class="rounded-md border border-slate-300 px-3 py-2 font-normal"
					></textarea>
				</label>

				<div class="mt-2 flex justify-end gap-2">
					<button
						type="button"
						class="rounded-md border border-slate-300 px-4 py-2 text-sm"
						onclick={cerrarModal}
					>
						Cancelar
					</button>
					<button
						type="submit"
						class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
						disabled={enviando}
					>
						{enviando ? 'Guardando…' : modo === 'editar' ? 'Guardar cambios' : 'Crear cliente'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
