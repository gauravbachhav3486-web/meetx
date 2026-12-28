alter table meetx_contacts add column if not exists phone text not null default '';
create index if not exists meetx_contacts_phone_idx on meetx_contacts (user_id, phone);

create table if not exists meetx_messages (
  id          serial primary key,
  room_code   text not null,
  user_id     text not null,
  from_name   text not null,
  text        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists meetx_messages_room_idx on meetx_messages (room_code, created_at);
