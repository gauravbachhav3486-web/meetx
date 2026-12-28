create table if not exists meetx_rooms (
  id          serial primary key,
  code        text not null unique,
  owner_id    text not null,
  name        text not null,
  purpose     text not null,
  media       text not null,
  persistent  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists meetx_rooms_owner_idx on meetx_rooms (owner_id);
create index if not exists meetx_rooms_code_idx on meetx_rooms (code);

create table if not exists meetx_contacts (
  id          serial primary key,
  user_id     text not null,
  name        text not null,
  note        text not null default '',
  room_code   text,
  created_at  timestamptz not null default now()
);
create index if not exists meetx_contacts_user_idx on meetx_contacts (user_id);

create table if not exists meetx_meetings (
  id          serial primary key,
  owner_id    text not null,
  title       text not null,
  purpose     text not null,
  media       text not null,
  room_code   text not null,
  starts_at   timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists meetx_meetings_owner_idx on meetx_meetings (owner_id);
