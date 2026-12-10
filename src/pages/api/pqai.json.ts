import type { APIRoute } from 'astro';
import {
  PQAI_FORK,
  PQAI_FORK_LABEL,
  PQAI_LAST_UPDATED,
  pqaiDecisions,
  pqaiStakeholders,
  pqaiViews,
} from '../../data/pqai';

// Emitted as a static artifact during `astro build`, served at
// https://forkcast.org/api/pqai.json — the curated content of the /pqai page,
// which renders client-side only.
//
// Each stakeholder carries its own view inline, so one entry answers "what does
// the PQAI transition mean for X". EIPs appear as ids only; their titles and
// statuses live in /api/eips.json.
export const prerender = true;

export const GET: APIRoute = () => {
  const payload = {
    generatedAt: new Date().toISOString(),
    /** When the curation was last brought up to date with the calls, YYYY-MM-DD. */
    lastUpdated: PQAI_LAST_UPDATED,
    fork: PQAI_FORK,
    forkLabel: PQAI_FORK_LABEL,
    url: '/pqai/',
    decisions: pqaiDecisions.map((d) => ({
      ...d,
      call: { ...d.call, url: `/calls/${d.call.path}/` },
    })),
    stakeholders: pqaiStakeholders.map((s) => ({
      ...s,
      url: `/pqai/?view=${s.key}`,
      view: pqaiViews[s.key] ?? null,
    })),
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
};
