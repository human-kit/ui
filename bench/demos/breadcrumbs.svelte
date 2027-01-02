<script>
	import { Breadcrumbs } from '@human-kit/ui/breadcrumbs';

	let { tick = 0 } = $props();
</script>

<Breadcrumbs.Root>
	<Breadcrumbs.List>
		<Breadcrumbs.Item>
			<Breadcrumbs.Link href="#home">Home</Breadcrumbs.Link>
			<Breadcrumbs.Separator>/</Breadcrumbs.Separator>
		</Breadcrumbs.Item>
		<Breadcrumbs.Item>
			<Breadcrumbs.Link href="#docs-{tick}">Docs {tick}</Breadcrumbs.Link>
			<Breadcrumbs.Separator>/</Breadcrumbs.Separator>
		</Breadcrumbs.Item>
		<Breadcrumbs.Item>
			<Breadcrumbs.Link current>Breadcrumbs</Breadcrumbs.Link>
		</Breadcrumbs.Item>
	</Breadcrumbs.List>
</Breadcrumbs.Root>
