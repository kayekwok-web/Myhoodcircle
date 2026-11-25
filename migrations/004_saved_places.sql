-- Cached places from app use + OSM picks (local-first search).

create table if not exists saved_places (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  label_norm text not null,
  lat double precision not null,
  lng double precision not null,
  kind text not null default 'place',
  osm_id text,
  source text not null default 'osm' check (source in ('seed', 'osm', 'user')),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create unique index if not exists saved_places_label_norm_uidx
  on saved_places (label_norm);

create index if not exists saved_places_label_norm_trgm_idx
  on saved_places (label_norm);

-- Seed common Norfolk spots so first searches stay local.
insert into saved_places (label, label_norm, lat, lng, kind, source)
values
  ('Wymondham, Norfolk', 'wymondham, norfolk', 52.5703, 1.1157, 'town', 'seed'),
  ('Cromer, Norfolk', 'cromer, norfolk', 52.9312, 1.3014, 'town', 'seed'),
  ('Norwich, Norfolk', 'norwich, norfolk', 52.6309, 1.2974, 'town', 'seed'),
  ('NR18 0PH', 'nr18 0ph', 52.5708, 1.112, 'postcode', 'seed'),
  ('NR27 9EP', 'nr27 9ep', 52.9305, 1.3019, 'postcode', 'seed'),
  ('QE Memorial Garden, Wymondham', 'qe memorial garden, wymondham', 52.5718, 1.1139, 'place', 'seed'),
  ('Cromer Pier', 'cromer pier', 52.9314, 1.3018, 'place', 'seed'),
  ('Wymondham Market Cross', 'wymondham market cross', 52.5701, 1.1115, 'place', 'seed')
on conflict (label_norm) do nothing;
