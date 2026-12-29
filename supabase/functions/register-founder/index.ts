import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

const MAX_FOUNDERS = 3;
const MAX_BODY_BYTES = 8192;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SQUAD_CODE_RE = /^[A-Z2-9]{6}$/;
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
      // Fallback to SUPABASE_SERVICE_ROLE_KEY below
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

function normalizeCredentials(
  rawIdentifier: string
): { email: string; baseUsername: string; isEmail: boolean } | { error: string } {
  const clean = rawIdentifier.trim().toLowerCase();
  if (!clean) return { error: 'Enter your email or username.' };

  if (clean.includes('@')) {
    if (!EMAIL_RE.test(clean) || clean.length > 120) {
      return { error: 'Enter a valid email address or simple username.' };
    }
    const base = clean
      .split('@')[0]
      .replace(/[^a-z0-9._-]/g, '')
      .replace(/^[^a-z0-9]+/, '')
      .slice(0, 20);
    const baseUsername = base.length >= 3 ? base : 'founder';
    return { email: clean, baseUsername, isEmail: true };
  }

  if (!USERNAME_RE.test(clean)) {
    return {
      error: 'Username must be 3–24 characters using lowercase letters, numbers, dots, hyphens, or underscores.',
    };
  }
  return { email: `${clean}@founders.local`, baseUsername: clean, isEmail: false };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const contentLength = Number(req.headers.get('content-length') || '0');
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request body too large.' }, 413);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const adminKey = getAdminKey();
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '';
  if (!supabaseUrl || !adminKey) {
    return jsonResponse({ error: 'Server auth configuration missing.' }, 500);
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return jsonResponse({ error: 'Could not read request body.' }, 400);
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request body too large.' }, 413);
  }

  let body: {
    action?: unknown;
    displayName?: unknown;
    identifier?: unknown;
    password?: unknown;
    inviteCode?: unknown;
  };
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const admin = createClient(supabaseUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // =========================================================================
  // ACTION 1: PRIVACY-PRESERVING USERNAME SIGN-IN FOR EMAIL-REGISTERED USERS
  // Never leaks a founder's private email address on unauthenticated requests.
  // =========================================================================
  if (body.action === 'signin_username') {
    const rawId = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const pwd = typeof body.password === 'string' ? body.password : '';
    if (!USERNAME_RE.test(rawId) || pwd.length < 6 || pwd.length > 128 || !anonKey) {
      return jsonResponse({ error: 'Incorrect username/email or password.' }, 401);
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('user_id')
      .eq('username', rawId)
      .maybeSingle();

    if (!profile?.user_id) {
      return jsonResponse({ error: 'Incorrect username/email or password.' }, 401);
    }

    const { data: userRes, error: userErr } = await admin.auth.admin.getUserById(profile.user_id);
    const resolvedEmail = userRes?.user?.email;
    if (userErr || !resolvedEmail) {
      return jsonResponse({ error: 'Incorrect username/email or password.' }, 401);
    }

    const anonClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signInData, error: signInErr } = await anonClient.auth.signInWithPassword({
      email: resolvedEmail,
      password: pwd,
    });

    if (signInErr || !signInData.session) {
      return jsonResponse({ error: 'Incorrect username/email or password.' }, 401);
    }

    return jsonResponse(
      {
        ok: true,
        session: {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        },
      },
      200
    );
  }

  // =========================================================================
  // ACTION 2: INVITE-GATED 3-FOUNDER REGISTRATION
  // =========================================================================
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  const rawIdentifier = typeof body.identifier === 'string' ? body.identifier : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const rawInvite = typeof body.inviteCode === 'string' ? body.inviteCode.trim().toUpperCase() : '';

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
  const { email, baseUsername, isEmail } = normalized;

  // 1. Check founder seat count (additionally enforced atomically by Postgres trigger trg_enforce_max_three_founders)
  const { count: existingCount, error: countErr } = await admin
    .from('profiles')
    .select('user_id', { count: 'exact', head: true });

  if (countErr) {
    return jsonResponse({ error: 'Could not verify founder seats.' }, 500);
  }
  if ((existingCount ?? 0) >= MAX_FOUNDERS) {
    return jsonResponse(
      { error: 'All 3 founder seats are already taken. Switch to Sign In with your existing account.' },
      403
    );
  }

  // 2. Require valid 6-char Squad Invite Code whenever a squad already exists (blocks unauthorized public signups)
  const { data: squads, error: squadsErr } = await admin
    .from('squads')
    .select('id, code')
    .order('created_at', { ascending: true });

  if (squadsErr) {
    return jsonResponse({ error: 'Could not verify squad invite code.' }, 500);
  }

  let targetSquad: { id: string; code: string } | null = null;
  if ((existingCount ?? 0) >= 1 && squads && squads.length > 0) {
    if (!SQUAD_CODE_RE.test(rawInvite)) {
      return jsonResponse(
        {
          error:
            'Enter the 6-character Squad Invite Code from your co-founder (or open their invite link) to claim a founder seat.',
        },
        403
      );
    }
    targetSquad = squads.find((s) => s.code === rawInvite) ?? null;
    if (!targetSquad) {
      return jsonResponse(
        { error: 'Invalid Squad Invite Code. Ask your co-founder for their 6-character invite link.' },
        403
      );
    }

    const { count: memberCount } = await admin
      .from('squad_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('squad_id', targetSquad.id);

    if ((memberCount ?? 0) >= MAX_FOUNDERS) {
      return jsonResponse({ error: 'All 3 seats in this squad are already filled.' }, 403);
    }
  }

  // 3. Allocate unique username (auto-suffix for email signups if local-part collides across domains)
  let username = baseUsername;
  if (!isEmail) {
    const { data: existingUsername } = await admin
      .from('profiles')
      .select('user_id')
      .eq('username', username)
      .maybeSingle();
    if (existingUsername) {
      return jsonResponse({ error: 'That username is already taken. Switch to Sign In.' }, 409);
    }
  } else {
    for (let suffix = 1; suffix <= 9; suffix++) {
      const candidate = suffix === 1 ? baseUsername : `${baseUsername}${suffix}`;
      const { data: clash } = await admin
        .from('profiles')
        .select('user_id')
        .eq('username', candidate)
        .maybeSingle();
      if (!clash) {
        username = candidate;
        break;
      }
    }
  }

  // 4. Create confirmed Supabase Auth user (app_metadata.founder_verified authorizes handle_new_user trigger)
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: {
      founder_verified: true,
    },
    user_metadata: {
      display_name: displayName,
      username,
    },
  });

  if (createErr || !created.user) {
    const msg = (createErr?.message || '').toLowerCase();
    if (msg.includes('3 founder seats')) {
      return jsonResponse(
        { error: 'All 3 founder seats are already taken. Switch to Sign In with your existing account.' },
        403
      );
    }
    if (msg.includes('already') || msg.includes('registered')) {
      return jsonResponse({ error: 'An account with this email or username already exists. Switch to Sign In.' }, 409);
    }
    return jsonResponse({ error: 'Could not create account. Check your details and try again.' }, 400);
  }

  const userId = created.user.id;

  // 5. Upsert profile & check errors (rollback auth user on any failure)
  const { error: profErr } = await admin.from('profiles').upsert({
    user_id: userId,
    display_name: displayName,
    username,
    updated_at: new Date().toISOString(),
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(userId).catch(() => {});
    return jsonResponse({ error: 'Could not finalize founder profile. Please try again.' }, 409);
  }

  // 6. Link into verified squad (or create initial squad if founder #1)
  let squadCode: string | null = null;
  if (targetSquad) {
    const { error: memErr } = await admin
      .from('squad_members')
      .upsert({ squad_id: targetSquad.id, user_id: userId, role: 'member' }, { onConflict: 'squad_id,user_id' });
    if (memErr) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      return jsonResponse({ error: 'All 3 seats in this squad are already filled.' }, 403);
    }
    squadCode = targetSquad.code;
  } else {
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = SQUAD_CODE_RE.test(rawInvite) ? rawInvite : generateSquadCode();
      const { data: newSquad, error: sqErr } = await admin
        .from('squads')
        .insert({ code, owner_id: userId })
        .select('id, code')
        .single();
      if (!sqErr && newSquad) {
        const { error: memErr } = await admin
          .from('squad_members')
          .upsert({ squad_id: newSquad.id, user_id: userId, role: 'owner' }, { onConflict: 'squad_id,user_id' });
        if (!memErr) {
          squadCode = newSquad.code;
          break;
        }
      }
    }
    if (!squadCode) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      return jsonResponse({ error: 'Could not initialize founder squad. Please try again.' }, 500);
    }
  }

  return jsonResponse({ ok: true, email, username, displayName, squadCode }, 201);
});
