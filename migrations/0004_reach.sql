create table if not exists meetx_reach (
  user_id      text primary key,
  phone        text not null,
  display_name text not null default ''
);
create unique index if not exists meetx_reach_phone_idx on meetx_reach (phone);

create table if not exists meetx_rings (
  id           serial primary key,
  from_user_id text not null,
  from_name    text not null,
  to_user_id   text not null,
  to_phone     text not null,
  room_code    text not null,
  media        text not null,
  status       text not null default 'ringing',
  created_at   timestamptz not null default now()
);
create index if not exists meetx_rings_to_idx on meetx_rings (to_user_id, status, created_at);
