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

create index if not exists saved_places_label_norm_trgm_idx
  on saved_places (label_norm);

-- Seed common Norfolk spots so first searches stay local.
insert into saved_places (label, label_norm, lat, lng, kind, source)
select v.label, v.label_norm, v.lat, v.lng, v.kind, 'seed'
from (values
  ('Wymondham, Norfolk', 'wymondham, norfolk', 52.5703, 1.1157, 'town'),
  ('Cromer, Norfolk', 'cromer, norfolk', 52.9312, 1.3014, 'town'),
  ('Norwich, Norfolk', 'norwich, norfolk', 52.6309, 1.2974, 'town'),
  ('NR18 0PH', 'nr18 0ph', 52.5708, 1.112, 'postcode'),
  ('NR27 9EP', 'nr27 9ep', 52.9305, 1.3019, 'postcode'),
  ('QE Memorial Garden, Wymondham', 'qe memorial garden, wymondham', 52.5718, 1.1139, 'place'),
  ('Cromer Pier', 'cromer pier', 52.9314, 1.3018, 'place'),
  ('Wymondham Market Cross', 'wymondham market cross', 52.5701, 1.1115, 'place')
) as v(label, label_norm, lat, lng, kind)
where not exists (select 1 from saved_places s where s.label_norm = v.label_norm);
