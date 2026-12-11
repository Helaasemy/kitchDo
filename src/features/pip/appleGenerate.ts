import { generateAsync, getAvailabilityAsync, schema } from 'expo-ai';

import type { PromptDraft } from './resolvePrompt';
import { logPip } from './log';

export type AppleGenerateResult =
  | { ok: true; draft: PromptDraft; source: 'apple' }
  | { ok: false; reason: string; refuse?: boolean };

const draftSchema = schema.object({
  kind: schema.enum(['draft', 'refuse'], {
    description:
      'draft = reusable checklist; refuse = not a checklist request (math, trivia, chat, etc.).',
  }),
  title: schema.string({
    description: 'Short checklist title when kind=draft; empty string when refuse.',
  }),
  tasks: schema.array(
    schema.string({
      description:
        'One essential actionable step. Skip filler and nice-to-haves the user did not ask for.',
    }),
    {
      minItems: 0,
      maxItems: 10,
    },
  ),
  frequency: schema.enum(['daily', 'weekly', 'monthly', 'once'], {
    description: 'How often the list repeats. Use once when refuse.',
  }),
});

/**
 * On-device generation (Apple Intelligence / Gemini Nano / browser) via expo-ai.
 * Returns ok:false when the model is missing or not ready — never throws to callers.
 * Sets refuse:true when the model decides the prompt is out of scope.
 */
export async function appleGenerate(input: {
  prompt: string;
  mode: 'home' | 'business';
}): Promise<AppleGenerateResult> {
  try {
    const availability = await getAvailabilityAsync();
    if (availability.status !== 'available') {
      const reason =
        availability.status === 'unavailable'
          ? availability.reason
          : availability.status;
      logPip('apple skipped', { status: availability.status, reason });
      return { ok: false, reason: String(reason) };
    }

    logPip('apple generating', {
      capabilities: availability.capabilities,
      mode: input.mode,
    });

    const result = await generateAsync(
      `Mode: ${input.mode === 'business' ? 'food business / site team' : 'household'}.
User asked: ${input.prompt}

Only create a checklist if they want a reusable list of actionable tasks (packing, cleaning, opening/closing, prep, routines, SOPs, pasted steps).
If they ask math, trivia, chat, jokes, definitions, coding help, or anything that is not a checklist job, set kind to refuse (empty title/tasks).
When kind=draft: clear title and 4–8 short essential tasks (max 10). Only what is clearly needed — no filler, no generic tips, no padding. Prefer once for trips/events; daily/weekly/monthly when it repeats.`,
      {
        instructions:
          'You only make precise, practical checklists for KitchDo. Prefer fewer essential steps over long padded lists. Never invent a checklist for off-topic questions. Match the user’s language for draft titles/tasks.',
        schema: draftSchema,
        maximumRetries: 1,
      },
    );

    const value = result.value;
    if (value.kind === 'refuse') {
      logPip('apple refused', { reason: 'not_checklist' });
      return { ok: false, reason: 'not_checklist', refuse: true };
    }

    const title = value.title.trim().slice(0, 80);
    const tasks = value.tasks
      .map((t) => t.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean)
      .slice(0, 10);
    const frequency = value.frequency;

    if (!title || tasks.length < 2) {
      logPip('apple weak draft', { title, taskCount: tasks.length });
      return { ok: false, reason: 'Weak Apple draft' };
    }

    logPip('apple succeeded', {
      provider: result.provider,
      model: result.model,
      format: result.format,
      title,
      taskCount: tasks.length,
    });

    return {
      ok: true,
      source: 'apple',
      draft: { title, tasks, frequency },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Apple path failed';
    logPip('apple failed', { reason });
    return { ok: false, reason };
  }
}
