import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { play } from '../../supabase/functions/play/handler.ts';

const read = (f) => readFile(new URL(`../../supabase/${f}`, import.meta.url), 'utf8');

/** Phần của Supabase mà schema.sql và social.sql dựa vào */
export const STUB = `
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, created_at timestamptz default now(), raw_user_meta_data jsonb, raw_app_meta_data jsonb);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users (id) on delete cascade, provider text, identity_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon, service_role;
`;

/** Postgres thật chạy trong bộ nhớ, với đúng các file SQL sẽ chạy trên máy chủ */
export async function open() {
  const db = new PGlite();
  await db.exec(STUB);
  await db.exec(await read('schema.sql'));
  const social = await read('social.sql');
  await db.exec(social);
  await db.exec(social); // chạy lại phải an toàn

  const call = (role, uid, name, args = {}) =>
    db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
      const keys = Object.keys(args);
      const values = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' && !Array.isArray(args[k]) ? JSON.stringify(args[k]) : args[k]));
      const { rows } = await tx.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as out`, values);
      return rows[0].out;
    });
  const user = async (name) => {
    const { rows } = await db.query(`insert into auth.users (email) values ($1) returning id`, [`${name}@bi-mat.vn`]);
    const id = rows[0].id;
    const rpc = (fn, args) => call('authenticated', id, fn, args);
    const me = await rpc('golfer_save', { p_name: name, p_level: 'b90', p_by_name: false, p_terms: true });
    return { id, name, code: me.profile.code, rpc, play: (body) => play(id, body, (fn, args) => call('service_role', null, fn, args)) };
  };
  const befriend = async (a, b) => b.rpc('friend_answer', { p_id: (await a.rpc('friend_ask', { p_code: b.code })).id, p_accept: true });
  return { db, call, user, befriend };
}
