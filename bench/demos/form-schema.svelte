<script>
	import { formDataToObject, validateForm } from '@human-kit/ui/form/schema';

	let { tick = 0 } = $props();
	let result = $state('');

	async function check() {
		const data = new FormData();
		data.set('email', 'ada@example.com');
		const schema = {
			'~standard': { version: 1, vendor: 'bench', validate: (value) => ({ value }) }
		};
		result = JSON.stringify([formDataToObject(data), await validateForm(schema, data)]);
	}
</script>

<button type="button" onclick={check}>Check {tick}</button>
<output>{result}</output>
