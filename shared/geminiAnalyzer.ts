export type AIAnalysisStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ImageQuality = 'clear' | 'moderate' | 'poor';

export interface StructuredItemAnalysis {
  category: string;
  item_type: string;
  colours: {
    primary: string;
    secondary: string | null;
  };
  brand: string | null;
  visible_features: string[];
  description_keywords: string[];
  image_quality: ImageQuality;
  shape_and_material: string;
  visual_facts: string[];
  description_attributes: {
    brand_or_model_refs: string[];
    colour_descriptions: string[];
    distinctive_characteristics: string[];
    synonyms: string[];
  };
  confidence: number;
  uncertainty_notes: string[];
}

export interface GeminiItemInput {
  item_name: string;
  category: string;
  brand: string | null;
  colour: string;
  description: string;
  traits_or_characteristics: string;
  image_base64: string;
  image_mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface GeminiCallOptions {
  apiKey: string;
  model: string;
  input: GeminiItemInput;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function asNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid Gemini response: "${fieldName}" must be a non-empty string.`);
  }
  return value.trim();
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error('Invalid Gemini response: nullable string field has invalid type.');
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.toLowerCase() !== 'none' ? trimmed : null;
}

function asStringArray(value: unknown, fieldName: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid Gemini response: "${fieldName}" must be an array.`);
  }
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function validateStructuredAnalysis(raw: unknown): StructuredItemAnalysis {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid Gemini response: root payload must be a JSON object.');
  }

  const obj = raw as Record<string, unknown>;

  if (!obj.colours || typeof obj.colours !== 'object' || Array.isArray(obj.colours)) {
    throw new Error('Invalid Gemini response: "colours" object is required.');
  }
  const coloursObj = obj.colours as Record<string, unknown>;

  if (
    !obj.description_attributes ||
    typeof obj.description_attributes !== 'object' ||
    Array.isArray(obj.description_attributes)
  ) {
    throw new Error('Invalid Gemini response: "description_attributes" object is required.');
  }
  const descAttr = obj.description_attributes as Record<string, unknown>;

  const qualityRaw = asNonEmptyString(obj.image_quality, 'image_quality').toLowerCase();
  const imageQuality: ImageQuality =
    qualityRaw === 'clear' || qualityRaw === 'moderate' || qualityRaw === 'poor'
      ? qualityRaw
      : 'moderate';

  const confidenceRaw = Number(obj.confidence);
  if (Number.isNaN(confidenceRaw) || confidenceRaw < 0 || confidenceRaw > 1) {
    throw new Error(
      'Invalid Gemini response: "confidence" must be a number between 0 and 1.'
    );
  }

  return {
    category: asNonEmptyString(obj.category, 'category'),
    item_type: asNonEmptyString(obj.item_type, 'item_type'),
    colours: {
      primary: asNonEmptyString(coloursObj.primary, 'colours.primary'),
      secondary: asNullableString(coloursObj.secondary),
    },
    brand: asNullableString(obj.brand),
    visible_features: asStringArray(obj.visible_features, 'visible_features'),
    description_keywords: asStringArray(
      obj.description_keywords,
      'description_keywords'
    ),
    image_quality: imageQuality,
    shape_and_material: asNonEmptyString(
      obj.shape_and_material,
      'shape_and_material'
    ),
    visual_facts: asStringArray(obj.visual_facts, 'visual_facts'),
    description_attributes: {
      brand_or_model_refs: asStringArray(
        descAttr.brand_or_model_refs,
        'description_attributes.brand_or_model_refs'
      ),
      colour_descriptions: asStringArray(
        descAttr.colour_descriptions,
        'description_attributes.colour_descriptions'
      ),
      distinctive_characteristics: asStringArray(
        descAttr.distinctive_characteristics,
        'description_attributes.distinctive_characteristics'
      ),
      synonyms: asStringArray(
        descAttr.synonyms,
        'description_attributes.synonyms'
      ),
    },
    confidence: Number(confidenceRaw.toFixed(3)),
    uncertainty_notes: asStringArray(obj.uncertainty_notes, 'uncertainty_notes'),
  };
}

export function buildGeminiRequestBody(input: GeminiItemInput) {
  const prompt = [
    'You are an objective lost-and-found item analyst.',
    'Analyze BOTH the attached photograph AND the non-personal item description below.',
    '',
    'CRITICAL RULES:',
    '1. Strictly distinguish visual facts observed directly in the photograph (`visual_facts`, `visible_features`, `colours`, `shape_and_material`, `image_quality`) from user-provided description attributes (`description_keywords`, `description_attributes`).',
    '2. NEVER invent or guess invisible, cropped, blurry, or obscured details (such as unobservable logos, serial numbers, or interior contents).',
    '3. If the brand/logo is not clearly recognizable in the image or text, set `brand` to null and explain in `uncertainty_notes`.',
    '4. Return valid JSON matching the exact schema.',
    '',
    'NON-PERSONAL ITEM CONTEXT (do not treat as visually confirmed unless seen in photo):',
    `- User Item Name: ${input.item_name}`,
    `- User Category: ${input.category}`,
    `- User Stated Brand: ${input.brand || 'Not specified'}`,
    `- User Stated Colour: ${input.colour}`,
    `- User Description: ${input.description}`,
    `- User Stated Traits: ${input.traits_or_characteristics}`,
  ].join('\n');

  return {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: input.image_mime_type,
              data: input.image_base64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        required: [
          'category',
          'item_type',
          'colours',
          'brand',
          'visible_features',
          'description_keywords',
          'image_quality',
          'shape_and_material',
          'visual_facts',
          'description_attributes',
          'confidence',
          'uncertainty_notes',
        ],
        properties: {
          category: { type: 'STRING' },
          item_type: { type: 'STRING' },
          colours: {
            type: 'OBJECT',
            required: ['primary', 'secondary'],
            properties: {
              primary: { type: 'STRING' },
              secondary: { type: 'STRING', nullable: true },
            },
          },
          brand: { type: 'STRING', nullable: true },
          visible_features: { type: 'ARRAY', items: { type: 'STRING' } },
          description_keywords: { type: 'ARRAY', items: { type: 'STRING' } },
          image_quality: { type: 'STRING', enum: ['clear', 'moderate', 'poor'] },
          shape_and_material: { type: 'STRING' },
          visual_facts: { type: 'ARRAY', items: { type: 'STRING' } },
          description_attributes: {
            type: 'OBJECT',
            required: [
              'brand_or_model_refs',
              'colour_descriptions',
              'distinctive_characteristics',
              'synonyms',
            ],
            properties: {
              brand_or_model_refs: { type: 'ARRAY', items: { type: 'STRING' } },
              colour_descriptions: { type: 'ARRAY', items: { type: 'STRING' } },
              distinctive_characteristics: { type: 'ARRAY', items: { type: 'STRING' } },
              synonyms: { type: 'ARRAY', items: { type: 'STRING' } },
            },
          },
          confidence: { type: 'NUMBER' },
          uncertainty_notes: { type: 'ARRAY', items: { type: 'STRING' } },
        },
      },
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function analyzeItemWithGemini({
  apiKey,
  model,
  input,
  fetchImpl = fetch,
  timeoutMs = 25000,
  maxRetries = 2,
  retryDelayMs = 600,
}: GeminiCallOptions): Promise<StructuredItemAnalysis> {
  if (!apiKey) {
    throw new Error('Server Gemini API key is not configured.');
  }

  const cleanModel = (model || DEFAULT_GEMINI_MODEL).replace(/^models\//, '');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;
  const body = JSON.stringify(buildGeminiRequestBody(input));

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (
        (response.status === 429 || response.status >= 500) &&
        attempt < maxRetries
      ) {
        await sleep(retryDelayMs * Math.pow(2, attempt));
        continue;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        if (response.status === 429) {
          throw new Error('Gemini API rate limit reached. Please retry shortly.');
        }
        throw new Error(
          `Gemini API error (${response.status}): ${errText.slice(0, 180) || response.statusText}`
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty response payload.');
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new Error('Gemini response was not valid JSON.');
      }

      return validateStructuredAnalysis(parsedJson);
    } catch (err) {
      clearTimeout(timer);
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted'));
      lastError = isAbort
        ? new Error('Gemini API request timed out.')
        : err instanceof Error
        ? err
        : new Error('Unexpected Gemini API failure.');

      if (attempt < maxRetries && isAbort) {
        await sleep(retryDelayMs * Math.pow(2, attempt));
        continue;
      }

      if (attempt >= maxRetries || !isAbort) {
        throw lastError;
      }
    }
  }

  throw lastError || new Error('Gemini analysis failed.');
}
