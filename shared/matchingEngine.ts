import type { StructuredItemAnalysis } from './geminiAnalyzer';

export type ConfidenceTier = 'high_priority' | 'review' | 'low_confidence';

export interface MatchWeights {
  image_similarity: number;
  item_characteristics: number;
  description_similarity: number;
  location_proximity: number;
  date_time_proximity: number;
}

export interface MatchThresholds {
  high_priority: number;
  review: number;
  low_confidence: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  image_similarity: 0.35,
  item_characteristics: 0.25,
  description_similarity: 0.20,
  location_proximity: 0.10,
  date_time_proximity: 0.10,
};

export const DEFAULT_MATCH_THRESHOLDS: MatchThresholds = {
  high_priority: 0.78,
  review: 0.55,
  low_confidence: 0.35,
};

export interface MatchCandidateRecord {
  id: string;
  report_type: 'lost' | 'found';
  user_id: string;
  case_id: string;
  item_name: string;
  category: string;
  brand: string | null;
  colour: string;
  description: string;
  traits: string;
  location_label: string;
  latitude: number | null;
  longitude: number | null;
  event_date: string;
  approximate_time: string;
  analysis: StructuredItemAnalysis | null;
}

export interface DimensionScore {
  score: number | null;
  status: 'evaluated' | 'unknown';
  weight: number;
  reason: string;
}

export interface ScoreBreakdown {
  image_similarity: DimensionScore;
  item_characteristics: DimensionScore;
  description_similarity: DimensionScore;
  location_proximity: DimensionScore;
  date_time_proximity: DimensionScore;
  weights: MatchWeights;
  available_evidence_ratio: number;
  unknown_dimensions: string[];
  comparison_method: string;
  distance_km: number | null;
  days_apart: number | null;
}

export interface MatchAIReasoning {
  visual_attribute_alignment: number | null;
  summary: string;
  matching_evidence: string[];
  discrepancies: string[];
  missing_or_unknown: string[];
  suggested_verification_questions: string[];
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'was',
  'were',
  'left',
  'found',
  'lost',
  'item',
  'have',
  'has',
  'into',
  'onto',
  'very',
  'some',
  'small',
  'large',
]);

function tokenize(values: Array<string | null | undefined>): Set<string> {
  const tokens = new Set<string>();
  for (const val of values) {
    if (!val) continue;
    const words = val
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
    for (const word of words) {
      tokens.add(word);
    }
  }
  return tokens;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function normalizedTextMatch(a: string | null | undefined, b: string | null | undefined): number | null {
  const cleanA = a?.trim().toLowerCase() || '';
  const cleanB = b?.trim().toLowerCase() || '';
  if (!cleanA || !cleanB || cleanA === 'unknown' || cleanB === 'unknown') {
    return null;
  }
  if (cleanA === cleanB) return 1;
  if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) return 0.85;
  return jaccardSimilarity(tokenize([cleanA]), tokenize([cleanB]));
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((r * c).toFixed(2));
}

export function scoreLocationProximity(
  a: MatchCandidateRecord,
  b: MatchCandidateRecord,
  weight: number
): { dimension: DimensionScore; distanceKm: number | null } {
  if (
    a.latitude === null ||
    a.longitude === null ||
    b.latitude === null ||
    b.longitude === null ||
    Number.isNaN(a.latitude) ||
    Number.isNaN(a.longitude) ||
    Number.isNaN(b.latitude) ||
    Number.isNaN(b.longitude)
  ) {
    return {
      distanceKm: null,
      dimension: {
        score: null,
        status: 'unknown',
        weight,
        reason: 'Missing map coordinates on one or both reports (treated as unknown).',
      },
    };
  }

  const dist = haversineDistanceKm(a.latitude, a.longitude, b.latitude, b.longitude);
  let score = 0.05;
  if (dist <= 0.5) score = 1.0;
  else if (dist <= 2) score = 0.9;
  else if (dist <= 5) score = 0.75;
  else if (dist <= 15) score = 0.5;
  else if (dist <= 50) score = 0.25;

  return {
    distanceKm: dist,
    dimension: {
      score,
      status: 'evaluated',
      weight,
      reason: `Approximate locations are ${dist} km apart.`,
    },
  };
}

function parseMinutesFromTime(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

export function scoreDateTimeProximity(
  lostReport: MatchCandidateRecord,
  foundReport: MatchCandidateRecord,
  weight: number
): { dimension: DimensionScore; daysApart: number | null } {
  if (!lostReport.event_date || !foundReport.event_date) {
    return {
      daysApart: null,
      dimension: {
        score: null,
        status: 'unknown',
        weight,
        reason: 'Missing event date on one or both reports (treated as unknown).',
      },
    };
  }

  const lostMs = Date.parse(`${lostReport.event_date}T00:00:00Z`);
  const foundMs = Date.parse(`${foundReport.event_date}T00:00:00Z`);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return {
      daysApart: null,
      dimension: {
        score: null,
        status: 'unknown',
        weight,
        reason: 'Unparseable date format (treated as unknown).',
      },
    };
  }

  const signedDaysDiff = Math.round((foundMs - lostMs) / (1000 * 60 * 60 * 24));
  const absDays = Math.abs(signedDaysDiff);

  // Found more than 1 day before lost date is chronologically unlikely (allows 1-day timezone/memory buffer)
  if (signedDaysDiff < -1) {
    return {
      daysApart: absDays,
      dimension: {
        score: 0.1,
        status: 'evaluated',
        weight,
        reason: `Found date is ${absDays} days before the reported lost date.`,
      },
    };
  }

  let score = 0.1;
  if (absDays === 0) {
    score = 0.95;
    const lostMin = parseMinutesFromTime(lostReport.approximate_time);
    const foundMin = parseMinutesFromTime(foundReport.approximate_time);
    if (lostMin !== null && foundMin !== null) {
      const hourDiff = Math.abs(foundMin - lostMin) / 60;
      if (hourDiff <= 2) score = 1.0;
      else if (hourDiff <= 6) score = 0.92;
      else score = 0.85;
    }
  } else if (absDays === 1) {
    score = 0.85;
  } else if (absDays <= 3) {
    score = 0.7;
  } else if (absDays <= 7) {
    score = 0.5;
  } else if (absDays <= 30) {
    score = 0.25;
  }

  return {
    daysApart: absDays,
    dimension: {
      score,
      status: 'evaluated',
      weight,
      reason:
        absDays === 0
          ? 'Reported on the same date.'
          : `Reported ${absDays} day(s) apart.`,
    },
  };
}

export function scoreItemCharacteristics(
  a: MatchCandidateRecord,
  b: MatchCandidateRecord,
  weight: number
): DimensionScore {
  const checks: Array<{ w: number; score: number }> = [];
  const unknownParts: string[] = [];

  // Category
  const catA = a.analysis?.category || a.category;
  const catB = b.analysis?.category || b.category;
  const catMatch = normalizedTextMatch(catA, catB);
  if (catMatch !== null) {
    checks.push({ w: 0.3, score: catMatch });
  } else {
    unknownParts.push('category');
  }

  // Item type / name
  const typeA = a.analysis?.item_type || a.item_name;
  const typeB = b.analysis?.item_type || b.item_name;
  const typeMatch = normalizedTextMatch(typeA, typeB);
  if (typeMatch !== null) {
    checks.push({ w: 0.25, score: typeMatch });
  } else {
    unknownParts.push('item_type');
  }

  // Brand (strictly unknown if missing on either report!)
  const brandA = a.analysis?.brand || a.brand;
  const brandB = b.analysis?.brand || b.brand;
  const brandMatch = normalizedTextMatch(brandA, brandB);
  if (brandMatch !== null) {
    checks.push({ w: 0.2, score: brandMatch });
  } else {
    unknownParts.push('brand');
  }

  // Primary colour
  const colA = a.analysis?.colours.primary || a.colour;
  const colB = b.analysis?.colours.primary || b.colour;
  const colMatch = normalizedTextMatch(colA, colB);
  if (colMatch !== null) {
    checks.push({ w: 0.2, score: colMatch });
  } else {
    unknownParts.push('primary_colour');
  }

  // Secondary colour (only evaluated if both present)
  const secA = a.analysis?.colours.secondary;
  const secB = b.analysis?.colours.secondary;
  const secMatch = normalizedTextMatch(secA, secB);
  if (secMatch !== null) {
    checks.push({ w: 0.05, score: secMatch });
  }

  if (checks.length === 0) {
    return {
      score: null,
      status: 'unknown',
      weight,
      reason: 'Insufficient characteristic fields to compare.',
    };
  }

  const totalW = checks.reduce((sum, item) => sum + item.w, 0);
  const weighted = checks.reduce((sum, item) => sum + item.w * item.score, 0);
  const normalized = Number((weighted / totalW).toFixed(3));

  return {
    score: normalized,
    status: 'evaluated',
    weight,
    reason:
      unknownParts.length > 0
        ? `Evaluated available attributes (${unknownParts.join(', ')} treated as unknown).`
        : 'All item characteristic fields evaluated.',
  };
}

export function scoreDescriptionSimilarity(
  a: MatchCandidateRecord,
  b: MatchCandidateRecord,
  weight: number
): DimensionScore {
  const tokensA = tokenize([
    a.item_name,
    a.description,
    a.traits,
    ...(a.analysis?.description_keywords || []),
    ...(a.analysis?.description_attributes.synonyms || []),
    ...(a.analysis?.description_attributes.distinctive_characteristics || []),
  ]);

  const tokensB = tokenize([
    b.item_name,
    b.description,
    b.traits,
    ...(b.analysis?.description_keywords || []),
    ...(b.analysis?.description_attributes.synonyms || []),
    ...(b.analysis?.description_attributes.distinctive_characteristics || []),
  ]);

  if (tokensA.size === 0 || tokensB.size === 0) {
    return {
      score: null,
      status: 'unknown',
      weight,
      reason: 'Missing descriptive tokens on one or both reports.',
    };
  }

  const sim = Number(jaccardSimilarity(tokensA, tokensB).toFixed(3));
  return {
    score: sim,
    status: 'evaluated',
    weight,
    reason: `Keyword & synonym overlap across descriptions (${Math.round(sim * 100)}%).`,
  };
}

export function scoreImageVisualAttributes(
  a: MatchCandidateRecord,
  b: MatchCandidateRecord,
  weight: number,
  geminiVisualAlignment: number | null
): DimensionScore {
  const visualTokensA = tokenize([
    a.analysis?.shape_and_material,
    a.analysis?.colours.primary,
    a.analysis?.colours.secondary,
    ...(a.analysis?.visible_features || []),
    ...(a.analysis?.visual_facts || []),
  ]);

  const visualTokensB = tokenize([
    b.analysis?.shape_and_material,
    b.analysis?.colours.primary,
    b.analysis?.colours.secondary,
    ...(b.analysis?.visible_features || []),
    ...(b.analysis?.visual_facts || []),
  ]);

  const hasDeterministicVisual = visualTokensA.size > 0 && visualTokensB.size > 0;
  const deterministicScore = hasDeterministicVisual
    ? jaccardSimilarity(visualTokensA, visualTokensB)
    : null;

  if (deterministicScore === null && geminiVisualAlignment === null) {
    return {
      score: null,
      status: 'unknown',
      weight,
      reason: 'Image-derived visual attributes unavailable for one or both reports.',
    };
  }

  let combined: number;
  if (deterministicScore !== null && geminiVisualAlignment !== null) {
    combined = deterministicScore * 0.4 + geminiVisualAlignment * 0.6;
  } else if (geminiVisualAlignment !== null) {
    combined = geminiVisualAlignment;
  } else {
    combined = deterministicScore as number;
  }

  return {
    score: Number(Math.max(0, Math.min(1, combined)).toFixed(3)),
    status: 'evaluated',
    weight,
    reason:
      geminiVisualAlignment !== null
        ? 'Combined AI-assisted visual attribute reasoning and extracted photo traits (not pixel embeddings).'
        : 'Deterministic overlap of extracted photograph attributes.',
  };
}

export function classifyConfidenceTier(
  totalScore: number,
  thresholds: MatchThresholds = DEFAULT_MATCH_THRESHOLDS
): ConfidenceTier | null {
  if (totalScore >= thresholds.high_priority) return 'high_priority';
  if (totalScore >= thresholds.review) return 'review';
  if (totalScore >= thresholds.low_confidence) return 'low_confidence';
  return null;
}

export function computeWeightedMatchScore(params: {
  lostReport: MatchCandidateRecord;
  foundReport: MatchCandidateRecord;
  geminiVisualAlignment?: number | null;
  weights?: MatchWeights;
  thresholds?: MatchThresholds;
}): {
  totalScore: number;
  confidenceTier: ConfidenceTier | null;
  breakdown: ScoreBreakdown;
} {
  const weights = params.weights ?? DEFAULT_MATCH_WEIGHTS;
  const thresholds = params.thresholds ?? DEFAULT_MATCH_THRESHOLDS;

  const imageDim = scoreImageVisualAttributes(
    params.lostReport,
    params.foundReport,
    weights.image_similarity,
    params.geminiVisualAlignment ?? null
  );
  const charDim = scoreItemCharacteristics(
    params.lostReport,
    params.foundReport,
    weights.item_characteristics
  );
  const descDim = scoreDescriptionSimilarity(
    params.lostReport,
    params.foundReport,
    weights.description_similarity
  );
  const { dimension: locDim, distanceKm } = scoreLocationProximity(
    params.lostReport,
    params.foundReport,
    weights.location_proximity
  );
  const { dimension: dateDim, daysApart } = scoreDateTimeProximity(
    params.lostReport,
    params.foundReport,
    weights.date_time_proximity
  );

  const dimensions: Array<[string, DimensionScore]> = [
    ['image_similarity', imageDim],
    ['item_characteristics', charDim],
    ['description_similarity', descDim],
    ['location_proximity', locDim],
    ['date_time_proximity', dateDim],
  ];

  const totalConfiguredWeight = dimensions.reduce((sum, [, d]) => sum + d.weight, 0);
  const evaluated = dimensions.filter(
    ([, d]) => d.status === 'evaluated' && d.score !== null
  );
  const unknownDimensions = dimensions
    .filter(([, d]) => d.status === 'unknown')
    .map(([name]) => name);

  const activeWeight = evaluated.reduce((sum, [, d]) => sum + d.weight, 0);
  const weightedSum = evaluated.reduce(
    (sum, [, d]) => sum + d.weight * (d.score ?? 0),
    0
  );

  const totalScore =
    activeWeight > 0 ? Number((weightedSum / activeWeight).toFixed(3)) : 0;
  const availableRatio =
    totalConfiguredWeight > 0
      ? Number((activeWeight / totalConfiguredWeight).toFixed(3))
      : 0;

  return {
    totalScore,
    confidenceTier: classifyConfidenceTier(totalScore, thresholds),
    breakdown: {
      image_similarity: imageDim,
      item_characteristics: charDim,
      description_similarity: descDim,
      location_proximity: locDim,
      date_time_proximity: dateDim,
      weights,
      available_evidence_ratio: availableRatio,
      unknown_dimensions: unknownDimensions,
      comparison_method:
        'Deterministic weighted scoring + Gemini structured attribute reasoning (no vector image embeddings)',
      distance_km: distanceKm,
      days_apart: daysApart,
    },
  };
}

export function validateMatchReasoning(raw: unknown): MatchAIReasoning {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid Gemini match comparison response.');
  }
  const obj = raw as Record<string, unknown>;
  const alignment = Number(obj.visual_attribute_alignment);
  if (Number.isNaN(alignment) || alignment < 0 || alignment > 1) {
    throw new Error('Invalid visual_attribute_alignment score.');
  }
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : 'Structured attribute comparison completed.';
  const toArr = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
      : [];

  return {
    visual_attribute_alignment: Number(alignment.toFixed(3)),
    summary,
    matching_evidence: toArr(obj.matching_evidence),
    discrepancies: toArr(obj.discrepancies),
    missing_or_unknown: toArr(obj.missing_or_unknown),
    suggested_verification_questions: toArr(obj.suggested_verification_questions),
  };
}

export async function comparePairWithGemini(params: {
  apiKey: string;
  model: string;
  lostReport: MatchCandidateRecord;
  foundReport: MatchCandidateRecord;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<MatchAIReasoning> {
  const { apiKey, model, lostReport, foundReport, fetchImpl = fetch, timeoutMs = 20000 } =
    params;

  const cleanModel = model.replace(/^models\//, '');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;

  const prompt = [
    'Compare a Lost item report and a Found item report using ONLY the structured attributes below.',
    'Do NOT assume missing attributes are mismatches; list missing attributes under `missing_or_unknown`.',
    'Never claim mathematical pixel similarity—evaluate semantic alignment of observed visual attributes.',
    'Do NOT verify ownership or declare a confirmed recovery.',
    '',
    'LOST ITEM:',
    JSON.stringify({
      category: lostReport.category,
      item_name: lostReport.item_name,
      brand: lostReport.brand,
      colour: lostReport.colour,
      description: lostReport.description,
      visual_analysis: lostReport.analysis,
    }),
    '',
    'FOUND ITEM:',
    JSON.stringify({
      category: foundReport.category,
      item_name: foundReport.item_name,
      brand: foundReport.brand,
      colour: foundReport.colour,
      description: foundReport.description,
      visual_analysis: foundReport.analysis,
    }),
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            required: [
              'visual_attribute_alignment',
              'summary',
              'matching_evidence',
              'discrepancies',
              'missing_or_unknown',
              'suggested_verification_questions',
            ],
            properties: {
              visual_attribute_alignment: { type: 'NUMBER' },
              summary: { type: 'STRING' },
              matching_evidence: { type: 'ARRAY', items: { type: 'STRING' } },
              discrepancies: { type: 'ARRAY', items: { type: 'STRING' } },
              missing_or_unknown: { type: 'ARRAY', items: { type: 'STRING' } },
              suggested_verification_questions: {
                type: 'ARRAY',
                items: { type: 'STRING' },
              },
            },
          },
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini match comparison failed (${response.status}).`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini returned empty match reasoning.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('Gemini match comparison returned invalid JSON.');
    }

    return validateMatchReasoning(parsed);
  } finally {
    clearTimeout(timer);
  }
}
