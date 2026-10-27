<script>
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	} = $props();
</script>

<tfoot
	bind:this={ref}
	data-slot="table-footer"
	class={cn("cn-table-footer", className)}
	{...restProps}
>
	{@render children?.()}
</tfoot>
