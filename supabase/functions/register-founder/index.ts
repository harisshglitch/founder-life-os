import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

const MAX_FOUNDERS = 3;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SQUAD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function getAdminKey(): string {
  const secretJson = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretJson) {
    try {
      const parsed = JSON.parse(secretJson) as Record<string, string>;
      if (parsed.default) return parsed.default;
    } catch {
      // fallback below
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function generateSquadCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += SQUAD_ALPHABET[bytes[i] % SQUAD_ALPHABET.length];
  }
  return out;
}

function normalizeCredentials(rawIdentifier: string): { email: string; username: string } | { error: string } {
  const clean = rawIdentifier.trim().toLowerCase();
  if (!clean) return { error: 'Enter a username or email.' };

  if (clean.includes('@')) {
    if (!EMAIL_RE.test(clean) || clean.length > 120) {
      return { error: 'Enter a valid email address or simple username.' };
    }
    const base = clean
      .split('@')[0]
      .replace(/[^a-z0-9._-]/g, '')
      .replace(/^[^a-z0-9]+/, '')
      .slice(0, 24);
    const username = base.length >= 3 ? base : `founder${Math.floor(100 + Math.random() * 900)}`;
    return { email: clean, username };
  }

  if (!USERNAME_RE.test(clean)) {
    return {
      error: 'Username must be 3–24 characters using lowercase letters, numbers, dots, hyphens, or underscores.',
    };
  }
  return { email: `${clean}@founders.local`, username: clean };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const adminKey = getAdminKey();
  if (!supabaseUrl || !adminKey) {
    return jsonResponse({ error: 'Server auth configuration missing.' }, 500);
  }

  let body: { displayName?: unknown; identifier?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  const rawIdentifier = typeof body.identifier === 'string' ? body.identifier : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (displayName.length < 1 || displayName.length > 60) {
    return jsonResponse({ error: 'Display name must be between 1 and 60 characters.' }, 400);
  }
  if (password.length < 6 || password.length > 128) {
    return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
  }

  const normalized = normalizeCredentials(rawIdentifier);
  if ('error' in normalized) {
    return jsonResponse({ error: normalized.error }, 400);
  }
  const { email, username } = normalized;

  const admin = createClient(supabaseUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Enforce strict 3-founder cap for this private 3-friend workspace
  const { count: existingCount, error: countErr } = await admin
    .from('profiles')
    .select('user_id', { count: 'exact', head: true });

  if (countErr) {
    return jsonResponse({ error: 'Could not verify founder seats.' }, 500);
  }
  if ((existingCount ?? 0) >= MAX_FOUNDERS) {
    return jsonResponse(
      { error: 'All 3 founder seats are already taken. Switch to Sign In with your existing username.' },
      403
    );
  }

  // 2. Ensure username is not already claimed
  const { data: existingUsername } = await admin
    .from('profiles')
    .select('user_id')
    .eq('username', username)
    .maybeSingle();

  if (existingUsername) {
    return jsonResponse({ error: 'That username is already taken. Switch to Sign In.' }, 409);
  }

  // 3. Create confirmed Supabase Auth user (works immediately without SMTP)
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: displayName,
      username,
    },
  });

  if (createErr || !created.user) {
    const msg = createErr?.message || 'Could not create account.';
    if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered')) {
      return jsonResponse({ error: 'Account already exists. Switch to Sign In.' }, 409);
    }
    return jsonResponse({ error: msg }, 400);
  }

  const userId = created.user.id;

  // 4. Race-safety check: if concurrent signups exceeded 3 seats, roll back this user
  const { count: postCount } = await admin
    .from('profiles')
    .select('user_id', { count: 'exact', head: true });
  if ((postCount ?? 0) > MAX_FOUNDERS) {
    await admin.auth.admin.deleteUser(userId);
    return jsonResponse(
      { error: 'All 3 founder seats are already taken. Switch to Sign In with your existing username.' },
      403
    );
  }

  // 5. Store username & display name on profile (Journal/Money stay private by default)
  await admin.from('profiles').upsert({
    user_id: userId,
    display_name: displayName,
    username,
    updated_at: new Date().toISOString(),
  });

  // 6. Auto-link all 3 founders into the shared 3-founder squad
  let squadCode: string | null = null;
  const { data: squads } = await admin
    .from('squads')
    .select('id, code')
    .order('created_at', { ascending: true })
    .limit(1);

  if (squads && squads.length > 0) {
    const primarySquad = squads[0];
    const { count: memberCount } = await admin
      .from('squad_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('squad_id', primarySquad.id);

    if ((memberCount ?? 0) < MAX_FOUNDERS) {
      await admin.from('squad_members').upsert(
        { squad_id: primarySquad.id, user_id: userId, role: 'member' },
        { onConflict: 'squad_id,user_id' }
      );
      squadCode = primarySquad.code;
    }
  } else {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateSquadCode();
      const { data: newSquad, error: sqErr } = await admin
        .from('squads')
        .insert({ code, owner_id: userId })
        .select('id, code')
        .single();
      if (!sqErr && newSquad) {
        await admin.from('squad_members').upsert(
          { squad_id: newSquad.id, user_id: userId, role: 'owner' },
          { onConflict: 'squad_id,user_id' }
        );
        squadCode = newSquad.code;
        break;
      }
    }
  }

  return jsonResponse({ ok: true, email, username, displayName, squadCode }, 201);
});
