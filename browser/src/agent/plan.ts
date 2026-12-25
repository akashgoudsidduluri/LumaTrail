// LumaTrail. The model describes outcomes. Only tool receipts can supply progress.
import { quote } from '@src/browser-control';
import type { Result } from '@src/browser-control';
import type { GuardState, TaskPlan, PlanStep } from '@src/store/types';
import type { AgentTool } from './tools';

const checks = ['inspect', 'confirm', 'save'] as const;
export const PLAN_TOOL: AgentTool = {
  name: 'plan',
  source: 'agent',
  group: 'working',
  description:
    'Track multi-step goals. Call first in a reply. Start with steps, revise approach, insert one prerequisite inspection before an open step, advance after evidence.',
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['action'],
    properties: {
      action: { type: 'string', enum: ['start', 'advance', 'revise', 'insert'] },
      steps: {
        type: 'array',
        minItems: 1,
        maxItems: 8,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['goal', 'check'],
          properties: {
            goal: { type: 'string', minLength: 1, maxLength: 120 },
            check: {
              type: 'string',
              enum: checks,
            },
            tabId: { type: 'integer', minimum: 0 },
          },
        },
      },
      approach: {
        type: 'string',
        maxLength: 120,
      },
    },
  },
};

const labels = ['[LumaTrail note:', '<browser-state', '</browser-state', '[[cite:'];
function label(value: unknown): string {
  if (typeof value !== 'string' || value.length > 120) return '';
  return quote(value, 120, { labels }).slice(1, -1);
}

export function pendingStep(plan?: TaskPlan): PlanStep | undefined {
  return plan?.steps[plan.index];
}

export function planStatus(plan: TaskPlan): string {
  const step = pendingStep(plan);
  if (!step) return `Plan finished (${plan.index}/${plan.steps.length}). Report only supported outcomes.`;
  const method = step.approach ? ' Approach ' + quote(step.approach) : '';
  const tab = step.tabId === undefined ? '' : ' on tab ' + step.tabId;
  return (
    `Plan step ${plan.index + 1}/${plan.steps.length} · ${step.check}${tab} · ${quote(step.goal)}.${method} ` +
    (plan.observed
      ? `Review the ${plan.observed} result. If it proves this goal, call plan advance first.`
      : 'Gather fresh evidence or finish partial.')
  );
}

export function changePlan(state: GuardState, args: Record<string, unknown>, blocked: boolean): Result {
  const fail = (text: string): Result => ({ ok: false, text: 'Plan unchanged. ' + text });
  if (args.action === 'start') {
    if (state.plan) return fail('This run already has a plan.');
    if (!Array.isArray(args.steps) || !args.steps.length || args.steps.length > 8) return fail('Supply 1–8 steps.');
    const steps: PlanStep[] = [];
    for (const raw of args.steps) {
      const goal = label(raw?.goal);
      const check = checks.find(c => c === raw?.check);
      const tabId = raw?.tabId;
      if (!goal || !check || (tabId !== undefined && (check === 'save' || !Number.isSafeInteger(tabId) || tabId < 0)))
        return fail('Use a goal and a valid check. Only browser steps can specify a tab.');
      steps.push({ goal, check, ...(tabId !== undefined ? { tabId } : {}) });
    }
    state.plan = { steps, index: 0 };
  } else {
    const plan = state.plan,
      step = pendingStep(plan);
    if (!plan || !step) return fail('No open step.');
    if (args.action === 'insert') {
      if (blocked || plan.observed || plan.steps.length >= 8 || !Array.isArray(args.steps) || args.steps.length !== 1)
        return fail('Insert one inspection only before an unresolved step, within eight total steps.');
      const raw = args.steps[0];
      const goal = label(raw?.goal);
      if (
        !goal ||
        raw.check !== 'inspect' ||
        (raw.tabId !== undefined && (!Number.isSafeInteger(raw.tabId) || raw.tabId < 0)) ||
        plan.steps.some(s => s.goal.toLowerCase() === goal.toLowerCase())
      )
        return fail('Use a distinct inspection goal.');
      plan.steps.splice(plan.index, 0, {
        goal,
        check: 'inspect',
        ...(raw.tabId !== undefined ? { tabId: raw.tabId } : {}),
      });
    } else if (args.action === 'revise') {
      const approach = label(args.approach);
      if (!approach) return fail('Provide a new approach.');
      if (step.check === 'save' && plan.observed)
        return fail('A file already completed. Review the receipt without saving again.');
      step.approach = approach;
      delete plan.observed;
    } else if (args.action === 'advance') {
      if (blocked || !plan.observed)
        return fail('No eligible result or an earlier action is unresolved. ' + planStatus(plan));
      step.completedBy = plan.observed;
      delete plan.observed;
      plan.index++;
    } else return fail('Choose start, advance, insert or revise.');
  }
  if (!state.plan) return fail('No active plan.');
  return { ok: true, text: planStatus(state.plan), data: { plan: structuredClone(state.plan) } };
}

/** Evidence qualifies a step for model review. It cannot establish the meaning of the result. */
export function observeStep(plan: TaskPlan, tool: string, tabId: number | undefined, failed: boolean, result?: Result) {
  const step = pendingStep(plan);
  if (!step || tool === 'plan' || tool === 'done') return;
  if (step.check === 'save') {
    if (tool === 'save_file' && !failed) plan.observed = 'save_file';
    return;
  }
  if (step.tabId !== undefined && step.tabId !== tabId) return;
  if (!result || tabId === undefined) return;
  if (result.receipt || failed || !result.ok || result.pending?.length || result.pageError) delete plan.observed;
  if (failed || !result.ok || result.pageError || result.pending?.length || result.receipt?.dispatched === 'unknown')
    return;
  const data = result.data as { met?: string; content?: string; matches?: number } | undefined;
  if (step.check === 'confirm') {
    if (result.receipt?.postcondition?.status === 'met' || (tool === 'wait' && data?.met && data.met !== 'time'))
      plan.observed = tool;
  } else if (
    (tool === 'snapshot' && result.page?.snapshot?.trim()) ||
    (tool === 'read' && (data?.content?.trim() || data?.matches)) ||
    (tool === 'find' && Array.isArray(result.data) && result.data.length)
  )
    plan.observed = tool;
}
