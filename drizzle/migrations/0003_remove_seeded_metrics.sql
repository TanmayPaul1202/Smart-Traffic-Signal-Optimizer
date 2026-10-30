DELETE FROM public.traffic_snapshots WHERE source = 'seed';
DELETE FROM public.signal_events WHERE detail LIKE 'Seed:%';
