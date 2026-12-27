export default {
  name: 'eugene-arcade',
  main: 'src/worker.js',
  compatibility_date: '2026-12-27',
  workers_dev: false,
  triggers: { crons: ['17 * * * *'] },
  routes: [{ pattern: 'play.duyuanjin2009.site', custom_domain: true }],
  d1_databases: [
    { binding: 'DB', database_name: 'eugene-arcade-db', database_id: 'e41f1a7a-2ed4-46dd-a0e1-8d56cb9cd9bd' },
  ],
  r2_buckets: [{ binding: 'GAMES', bucket_name: 'eugene-arcade-games' }],
  assets: { directory: './public', binding: 'ASSETS', html_handling: 'none', not_found_handling: 'none' },
  observability: { enabled: true, traces: { enabled: true, head_sampling_rate: 0.05 } },
};
