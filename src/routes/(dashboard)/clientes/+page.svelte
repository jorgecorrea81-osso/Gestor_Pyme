<script>
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArchivosCliente from '#lib/components/ArchivosCliente.svelte';
	import { formatearFecha } from '#lib/formato';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Dialog, DialogContent, DialogHeader, DialogTitle } from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/ui/table/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';

	let { data, form } = $props();

	const POR_PAGINA = 20;

	let showModal = $state(false);
	let modo = $state('crear');
	let enviando = $state(false);
	let busqueda = $state('');
	let pagina = $state(1);
	let mostrarInactivos = $state(false);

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
	/** @type {{ id: string, file: File, tipo: string }[]} */
	let archivos = $state([]);
	let archivosBloqueados = $state(false);

	const filtrados = $derived.by(() => {
		const consulta = busqueda.trim().toLowerCase();
		return data.clientes.filter((cliente) => {
			if (!mostrarInactivos && !cliente.activo) return false;
			if (!consulta) return true;
			return [cliente.nombre, cliente.rfc, cliente.empresa].some((valor) =>
				(valor ?? '').toLowerCase().includes(consulta)
			);
		});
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
		archivos = [];
		archivosBloqueados = false;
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

	/** @param {boolean} abierto */
	function alCambiarDialogo(abierto) {
		if (!abierto && enviando) {
			showModal = true;
			return;
		}
		showModal = abierto;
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

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Clientes</h1>
			<p class="page-lead">Clientes activos del despacho.</p>
		</div>
		<Button type="button" onclick={abrirCrear}>Nuevo cliente</Button>
	</div>

	{#if form?.flash}
		<p class="notice {form.archivosFallidos?.length ? 'notice-warn' : 'notice-ok'}">{form.flash}</p>
	{/if}
	{#if form?.accion === 'desactivar' && form?.errors?.form}
		<p class="notice notice-error">{form.errors.form}</p>
	{/if}

	<Card>
		<div class="filters">
			<div class="grid gap-2">
				<Label for="buscar-cliente">Buscar</Label>
				<Input
					id="buscar-cliente"
					placeholder="Nombre, RFC o empresa"
					value={busqueda}
					oninput={(event) => {
						busqueda = event.currentTarget.value;
						pagina = 1;
					}}
				/>
			</div>
			<label class="flex items-center gap-2 text-sm" for="mostrar-inactivos">
				<input
					id="mostrar-inactivos"
					type="checkbox"
					bind:checked={mostrarInactivos}
					onchange={() => (pagina = 1)}
				/>
				Mostrar inactivos
			</label>
		</div>

		<div class="tabla-escritorio">
			<Table class="min-w-[52rem]">
				<TableHeader>
					<TableRow class="bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]">
						<TableHead class="text-[var(--color-primary-dark)]">Nombre</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Empresa</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">RFC</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Correo</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Teléfono</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Fecha de alta</TableHead>
						<TableHead class="text-[var(--color-primary-dark)]">Acciones</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#if visibles.length === 0}
						<TableRow>
							<TableCell class="empty whitespace-normal" colspan={7}>
								{data.clientes.some((cliente) => mostrarInactivos || cliente.activo)
									? 'Ningún cliente coincide con la búsqueda.'
									: 'Todavía no hay clientes activos.'}
							</TableCell>
						</TableRow>
					{:else}
						{#each visibles as cliente (cliente.id)}
							<TableRow>
								<TableCell class="whitespace-normal">
									<div class="actions">
										<a class="link" href={resolve('/clientes/[id]', { id: cliente.id })}>
											{cliente.nombre}
										</a>
										{#if !cliente.activo}
											<Badge variant="outline" class="badge badge-inactivo">Inactivo</Badge>
										{/if}
										{#if !cliente.activo && cliente.saldoPendiente > 0}
											<Badge
												variant="outline"
												class="border-transparent bg-[var(--color-highlight-soft)] text-[var(--color-ink)]"
											>
												Saldo pendiente
											</Badge>
										{/if}
									</div>
								</TableCell>
								<TableCell class="whitespace-normal">{cliente.empresa || '—'}</TableCell>
								<TableCell class="whitespace-normal">{cliente.rfc || '—'}</TableCell>
								<TableCell class="whitespace-normal">{cliente.correo}</TableCell>
								<TableCell class="whitespace-normal">{cliente.telefono || '—'}</TableCell>
								<TableCell class="whitespace-normal">{formatearFecha(cliente.creadoEn)}</TableCell>
								<TableCell class="whitespace-normal">
									<div class="actions">
										<Button variant="outline" size="sm" href={resolve('/clientes/[id]', { id: cliente.id })}>
											Ver
										</Button>
										{#if cliente.activo}
											<Button type="button" variant="outline" size="sm" onclick={() => abrirEditar(cliente)}>
												Editar
											</Button>
											<form
												method="POST"
												action={`${resolve('/clientes/[id]', { id: cliente.id })}?/desactivar`}
												use:enhance={({ cancel }) => {
													if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) {
														cancel();
													}
												}}
											>
												<span class="inline-flex" title={cliente.avisoSaldo || undefined}>
													<Button
														type="submit"
														variant="outline"
														size="sm"
														disabled={cliente.saldoPendiente > 0}
													>
														Desactivar
													</Button>
												</span>
											</form>
										{:else}
											<form
												method="POST"
												action={`${resolve('/clientes/[id]', { id: cliente.id })}?/reactivar`}
												use:enhance
											>
												<Button type="submit" variant="outline" size="sm">Reactivar</Button>
											</form>
										{/if}
									</div>
									{#if cliente.activo && cliente.saldoPendiente > 0}
										<p class="muted">{cliente.avisoSaldo}</p>
									{/if}
								</TableCell>
							</TableRow>
						{/each}
					{/if}
				</TableBody>
			</Table>
		</div>

		<div class="lista-movil">
			{#if visibles.length === 0}
				<p class="empty">
					{data.clientes.some((cliente) => mostrarInactivos || cliente.activo)
						? 'Ningún cliente coincide con la búsqueda.'
						: 'Todavía no hay clientes activos.'}
				</p>
			{:else}
				{#each visibles as cliente (cliente.id)}
					<Card class="lista-movil-card shadow-none">
						<CardHeader class="gap-2">
							<CardTitle class="text-base">
								<a class="link" href={resolve('/clientes/[id]', { id: cliente.id })}>{cliente.nombre}</a>
							</CardTitle>
							<div class="actions">
								{#if !cliente.activo}
									<Badge variant="outline" class="badge badge-inactivo">Inactivo</Badge>
								{/if}
								{#if cliente.saldoPendiente > 0}
									<Badge
										variant="outline"
										class="border-transparent bg-[var(--color-highlight-soft)] text-[var(--color-ink)]"
									>
										Saldo pendiente
									</Badge>
								{/if}
							</div>
						</CardHeader>
						<CardContent>
							<dl class="lista-movil-meta">
								<div>
									<dt>Empresa</dt>
									<dd>{cliente.empresa || '—'}</dd>
								</div>
								<div>
									<dt>RFC</dt>
									<dd>{cliente.rfc || '—'}</dd>
								</div>
								<div>
									<dt>Correo</dt>
									<dd>{cliente.correo}</dd>
								</div>
							</dl>
							{#if cliente.activo && cliente.saldoPendiente > 0}
								<p class="muted">{cliente.avisoSaldo}</p>
							{/if}
							<div class="lista-movil-acciones">
								<Button variant="outline" size="sm" href={resolve('/clientes/[id]', { id: cliente.id })}>
									Ver
								</Button>
								{#if cliente.activo}
									<Button type="button" variant="outline" size="sm" onclick={() => abrirEditar(cliente)}>
										Editar
									</Button>
									<form
										method="POST"
										action={`${resolve('/clientes/[id]', { id: cliente.id })}?/desactivar`}
										use:enhance={({ cancel }) => {
											if (!confirm('¿Desactivar este cliente? Dejará de aparecer en el listado.')) {
												cancel();
											}
										}}
									>
										<span class="inline-flex" title={cliente.avisoSaldo || undefined}>
											<Button
												type="submit"
												variant="outline"
												size="sm"
												disabled={cliente.saldoPendiente > 0}
											>
												Desactivar
											</Button>
										</span>
									</form>
								{:else}
									<form
										method="POST"
										action={`${resolve('/clientes/[id]', { id: cliente.id })}?/reactivar`}
										use:enhance
									>
										<Button type="submit" variant="outline" size="sm">Reactivar</Button>
									</form>
								{/if}
							</div>
						</CardContent>
					</Card>
				{/each}
			{/if}
		</div>

		{#if filtrados.length > 0}
			<div class="pager">
				<p class="muted">{desde}–{hasta} de {filtrados.length}</p>
				<div class="pager-actions">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={paginaSegura <= 1}
						onclick={() => (pagina = paginaSegura - 1)}
					>
						Anterior
					</Button>
					<span class="muted">Página {paginaSegura} de {totalPaginas}</span>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={paginaSegura >= totalPaginas}
						onclick={() => (pagina = paginaSegura + 1)}
					>
						Siguiente
					</Button>
				</div>
			</div>
		{/if}
	</Card>
</div>

<Dialog bind:open={showModal} onOpenChange={alCambiarDialogo}>
	<DialogContent class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
		<DialogHeader>
			<DialogTitle id="titulo-cliente">
				{modo === 'editar' ? 'Editar cliente' : 'Nuevo cliente'}
			</DialogTitle>
		</DialogHeader>

			{#if errorCampo('form')}
				<p class="notice notice-error">{errorCampo('form')}</p>
			{/if}

			<form
				method="POST"
				enctype="multipart/form-data"
				action={modo === 'editar' ? '?/editar' : '?/crear'}
				class="form-grid"
				use:enhance={() => {
					enviando = true;
					return async ({ result, update }) => {
						await update();
						enviando = false;
						if (result.type === 'success') {
							await invalidate('app:clientes');
							showModal = false;
							borrador = vacio();
							archivos = [];
						} else {
							archivos = [...archivos];
						}
					};
				}}
			>
				{#if modo === 'editar'}
					<input type="hidden" name="id" value={borrador.id} />
				{/if}

				<div class="grid gap-2">
					<Label for="cliente-nombre">Nombre</Label>
					<Input
						id="cliente-nombre"
						name="nombre"
						required
						bind:value={borrador.nombre}
						aria-invalid={errorCampo('nombre') ? true : undefined}
					/>
					{#if errorCampo('nombre')}
						<span class="field-error">{errorCampo('nombre')}</span>
					{/if}
				</div>

				<div class="grid gap-2">
					<Label for="cliente-empresa">Empresa</Label>
					<Input id="cliente-empresa" name="empresa" bind:value={borrador.empresa} />
				</div>

				<div class="grid gap-2">
					<Label for="cliente-rfc">RFC</Label>
					<Input
						id="cliente-rfc"
						name="rfc"
						maxlength="13"
						bind:value={borrador.rfc}
						class="uppercase"
						aria-invalid={errorCampo('rfc') ? true : undefined}
					/>
					{#if errorCampo('rfc')}
						<span class="field-error">{errorCampo('rfc')}</span>
					{/if}
				</div>

				<div class="grid gap-2">
					<Label for="cliente-correo">Correo</Label>
					<Input
						id="cliente-correo"
						name="correo"
						type="email"
						required
						bind:value={borrador.correo}
						aria-invalid={errorCampo('correo') ? true : undefined}
					/>
					{#if errorCampo('correo')}
						<span class="field-error">{errorCampo('correo')}</span>
					{/if}
				</div>

				<div class="grid gap-2">
					<Label for="cliente-telefono">Teléfono</Label>
					<Input id="cliente-telefono" name="telefono" bind:value={borrador.telefono} />
				</div>

				<div class="grid gap-2">
					<Label for="cliente-direccion">Dirección</Label>
					<Input id="cliente-direccion" name="direccion" bind:value={borrador.direccion} />
				</div>

				<div class="grid gap-2">
					<Label for="cliente-notas">Notas</Label>
					<Textarea id="cliente-notas" name="notas" rows="3" bind:value={borrador.notas} />
				</div>

				{#if modo === 'crear'}
					<ArchivosCliente
						bind:archivos
						bind:bloqueado={archivosBloqueados}
						errorServidor={errorCampo('archivos')}
					/>
				{/if}

				<div class="form-actions">
					<Button type="button" variant="outline" onclick={cerrarModal}>Cancelar</Button>
					<Button
						type="submit"
						disabled={enviando || (modo === 'crear' && (archivosBloqueados || archivos.some((archivo) => !archivo.tipo)))}
					>
						{enviando ? 'Guardando…' : modo === 'editar' ? 'Guardar cambios' : 'Crear cliente'}
					</Button>
				</div>
			</form>
	</DialogContent>
</Dialog>
