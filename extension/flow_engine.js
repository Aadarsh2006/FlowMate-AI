// flow_engine.js
// This module exports computeFlowScore; for MV3, we'll keep it simple and import-like usage can be replaced by copying the function into service-worker.js if needed.

export function computeFlowScore(metrics) {
  // metrics: { typingSpeed: charsPerMin, mouseActivity: eventsPerMin, tabSwitchRate: switchesPerMin, idleSeconds, distractionActive }
  const typingFactor = Math.min(metrics.typingSpeed / 200, 1);
  const mouseFactor = Math.min(metrics.mouseActivity / 100, 1);
  const tabPenalty = Math.min(metrics.tabSwitchRate / 10, 1);
  const idlePenalty = Math.min(metrics.idleSeconds / 60, 1);

  let score = 60;
  score += typingFactor * 25;
  score += mouseFactor * 10;
  score -= tabPenalty * 20;
  score -= idlePenalty * 15;
  if (metrics.distractionActive) score -= 30;
  score = Math.round(Math.max(0, Math.min(100, score)));
  let state = 'distracted';
  if (score >= 70) state = 'flow';
  else if (score >= 40) state = 'working';
  return { score, state };
}
