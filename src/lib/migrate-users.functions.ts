import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const UserSchema = z.object({
  old_id: z.number(),
  email: z.string().email(),
  username: z.string(),
  legacy_password_hash: z.string(),
  display_name: z.string().nullable().optional(),
  is_admin: z.boolean().optional(),
  legacy_data: z.record(z.string(), z.any()).optional(),
});

const BodySchema = z.object({
  secret: z.string(),
  users: z.array(UserSchema).max(50),
});

export const migrateUsers = createServerFn({ method: 'POST' })
  .inputValidator((data: unknown) => BodySchema.parse(data))
  .handler(async ({ data }) => {
    const expected = process.env.MIGRATION_SECRET;
    if (!expected) throw new Error('MIGRATION_SECRET not configured');
    if (data.secret !== expected) throw new Error('Unauthorized');

    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const results: Array<{ old_id: number; email: string; status: string; error?: string; user_id?: string }> = [];

    for (const u of data.users) {
      try {
        const randomPw = crypto.randomUUID() + crypto.randomUUID();
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: u.email,
          password: randomPw,
          email_confirm: true,
          user_metadata: { legacy_migrated: true, old_id: u.old_id, username: u.username },
        });

        const userId = created?.user?.id;
        if (createErr || !userId) {
          const msg = createErr?.message ?? 'unknown';
          if (/registered|exists|duplicate/i.test(msg)) {
            results.push({ old_id: u.old_id, email: u.email, status: 'skipped_exists' });
          } else {
            results.push({ old_id: u.old_id, email: u.email, status: 'error', error: msg });
          }
          continue;
        }

        const { error: profErr } = await supabaseAdmin.from('profiles').upsert({
          id: userId,
          username: u.username,
          display_name: u.display_name ?? u.username,
          old_id: u.old_id,
          legacy_password_hash: u.legacy_password_hash,
          legacy_data: u.legacy_data ?? {},
        }, { onConflict: 'id' });

        if (profErr) {
          results.push({ old_id: u.old_id, email: u.email, status: 'profile_error', error: profErr.message, user_id: userId });
          continue;
        }

        if (u.is_admin) {
          await supabaseAdmin.from('user_roles').upsert({ user_id: userId, role: 'admin' }, { onConflict: 'user_id,role' });
        }

        results.push({ old_id: u.old_id, email: u.email, status: 'created', user_id: userId });
      } catch (e) {
        results.push({ old_id: u.old_id, email: u.email, status: 'error', error: (e as Error).message });
      }
    }

    return { results };
  });