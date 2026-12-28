<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';

	const cities = ['القاهرة', 'بيروت', 'عمّان', 'الدوحة', 'مسقط', 'تونس'];
	const stores = cities.map((city, i) => ({
		id: i + 1,
		city,
		units: 120 + ((i * 37) % 90),
		total: 4000 + ((i * 917) % 3000)
	}));
</script>

<div dir="rtl" lang="ar" class="w-full min-w-0">
	<Grid
		items={stores}
		aria-label="المبيعات"
		class="demo-grid"
		columns={[
			{
				accessorKey: 'city',
				header: 'المدينة',
				rowHeader: true,
				sortable: true,
				width: '1fr',
				minWidth: 110
			},
			{ accessorKey: 'units', header: 'الوحدات', sortable: true, align: 'right', width: 110 },
			{ accessorKey: 'total', header: 'المجموع', sortable: true, align: 'right', width: 110 }
		]}
	/>
</div>
