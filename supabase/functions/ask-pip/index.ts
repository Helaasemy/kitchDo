import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'gpt-4o-mini';

type CatalogItem = {
  id?: string;
  title?: string;
  category?: string;
  searchTerms?: string[];
};

type Body = {
  prompt?: string;
  mode?: string;
  kitchenId?: string;
  catalog?: CatalogItem[];
};

type AiResult =
  | { kind: 'catalog'; presetId: string }
  | {
      kind: 'draft';
      title: string;
      tasks: string[];
      frequency: 'daily' | 'weekly' | 'monthly' | 'once';
    }
  | { kind: 'refuse'; reason: string };

function json(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    return await handle(req);
  } catch {
    return json(500, { error: 'Unexpected error' });
  }
});

async function handle(req: Request): Promise<Response> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'Missing authorization' });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2000) : '';
  const kitchenId = typeof body.kitchenId === 'string' ? body.kitchenId : '';
  const mode = body.mode === 'business' ? 'business' : 'home';
  const catalog = Array.isArray(body.catalog) ? body.catalog.slice(0, 80) : [];

  if (prompt.length < 8 || !kitchenId) {
    return json(400, { error: 'Missing fields' });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  if (!url || !anon || !service) return json(500, { error: 'Server misconfigured' });
  if (!openaiKey) return json(503, { error: 'AI unavailable' });

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userError,
  } = await asUser.auth.getUser();
  if (userError || !user) return json(401, { error: 'Unauthorized' });

  const admin = createClient(url, service);
  const { data: actor, error: actorError } = await admin
    .from('kdo_kitchen_members')
    .select('role, can_edit_templates')
    .eq('kitchen_id', kitchenId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (actorError) return json(500, { error: 'Could not verify membership' });
  if (!actor || (actor.role !== 'admin' && !actor.can_edit_templates)) {
    return json(403, { error: 'Not allowed' });
  }

  const catalogLines = catalog
    .filter((row) => typeof row.id === 'string' && typeof row.title === 'string')
    .map((row) => {
      const terms = Array.isArray(row.searchTerms)
        ? row.searchTerms.filter((t) => typeof t === 'string').slice(0, 6).join(', ')
        : '';
      return `- ${row.id} | ${row.category ?? '?'} | ${row.title}${terms ? ` | ${terms}` : ''}`;
    })
    .join('\n');

  const system = `You help KitchDo turn a short wish into a reusable checklist.
Prefer matching an existing catalog preset when it clearly fits.
Mode: ${mode} (home = household, business = food/site team).
Return ONLY JSON with one of:
{"kind":"catalog","presetId":"<id from list>"}
{"kind":"draft","title":"...","tasks":["..."],"frequency":"daily"|"weekly"|"monthly"|"once"}
{"kind":"refuse","reason":"not_checklist"}
Rules:
- catalog only if the preset is a clear match; presetId must be from the list
- draft ONLY when the user wants a reusable list of actionable tasks (packing, cleaning, opening/closing, prep, routines, SOPs, pasted steps)
- refuse for math, trivia, chat, jokes, definitions, coding help, or anything that is not a checklist job — never invent a fake checklist
- draft: 4–8 short actionable tasks (max 10). Only steps that are clearly needed for what the user asked — no filler, no generic tips, no nice-to-haves they did not imply
- prefer fewer precise tasks over padding to hit a count
- no numbering, no fluff wording
- frequency once for one-off (travel, event); daily/weekly/monthly when repeating
- language of title/tasks should match the user's prompt language`;

  const userMsg = `User request:\n${prompt}\n\nCatalog:\n${catalogLines || '(empty)'}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${openaiKey}`,
    'Content-Type': 'application/json',
  };
  const tracking = Deno.env.get('OPENAI_TRACKING_KEY');
  if (tracking) headers['X-KitchDo-Tracking'] = tracking;

  const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userMsg },
      ],
    }),
  });

  if (!aiRes.ok) {
    const detail = await aiRes.text().catch(() => '');
    return json(502, {
      error: 'Model failed',
      detail: detail.slice(0, 200),
    });
  }

  const payload = (await aiRes.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const raw = payload.choices?.[0]?.message?.content ?? '';
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json(502, { error: 'Bad model JSON' });
  }

  const result = normalize(parsed, catalog);
  if (!result) return json(502, { error: 'Invalid model result' });
  return json(200, { ...result, source: 'cloud', model: MODEL });
}

function normalize(value: unknown, catalog: CatalogItem[]): AiResult | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (row.kind === 'catalog' && typeof row.presetId === 'string') {
    const id = row.presetId.trim();
    if (!catalog.some((c) => c.id === id)) return null;
    return { kind: 'catalog', presetId: id };
  }
  if (row.kind === 'refuse') {
    const reason =
      typeof row.reason === 'string' && row.reason.trim()
        ? row.reason.trim().slice(0, 80)
        : 'not_checklist';
    return { kind: 'refuse', reason };
  }
  if (row.kind === 'draft') {
    const title = typeof row.title === 'string' ? row.title.trim().slice(0, 80) : '';
    const frequency =
      row.frequency === 'daily' ||
      row.frequency === 'weekly' ||
      row.frequency === 'monthly' ||
      row.frequency === 'once'
        ? row.frequency
        : 'once';
    const tasks = Array.isArray(row.tasks)
      ? row.tasks
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.replace(/^[-*•\d.)\s]+/, '').trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];
    if (!title || tasks.length < 2) return null;
    return { kind: 'draft', title, tasks, frequency };
  }
  return null;
}
