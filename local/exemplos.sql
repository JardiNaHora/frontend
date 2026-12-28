-- Dados de exemplo da versão local. Pessoas e viagens são inventadas. Pode rodar de novo: nada se repete.
create extension if not exists pgcrypto;

with contas (email, papel) as (values ('admin@exemplo.test', 'ADMIN'), ('passageiro@exemplo.test', 'USER')),
novas as (
  insert into tb_user (user_id, username, email, password, is_enabled, email_confirmed,
                       account_non_expired, account_non_locked, credentials_non_expired)
  select gen_random_uuid(), email, email, crypt('jardineira', gen_salt('bf', 10)), true, true, true, true, true
  from contas where not exists (select 1 from tb_user where username = email)
  returning user_id, username
)
insert into user_role (user_id, role_id)
select user_id, role_id from novas join contas on email = username join tb_user_roles on role_name = papel;

-- Viagens dos dias úteis das últimas seis semanas, só se ainda não houver nenhuma.
insert into tb_travel (id, driver, vehicle, date, start_time, end_time, number_of_trips, distance_traveled)
select gen_random_uuid(), (array['Carlos Exemplo', 'Rita Exemplo'])[1 + n % 2], 'Jardineira 1',
       dia + time '12:00', dia + time '10:00', dia + time '22:00', 20 + n % 3, 2 * (20 + n % 3)
from (select current_date - n as dia, n from generate_series(1, 42) as n) as dias
where extract(isodow from dia) < 6 and not exists (select 1 from tb_travel);
