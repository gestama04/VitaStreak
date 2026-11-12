import {
  GoogleGenerativeAI,
  type Part,
} from '@google/generative-ai'

type GeminiContentPart = string | Part

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

const genAI = new GoogleGenerativeAI(Deno.env.get('GEMINI_API_KEY') ?? '')

const GEMINI_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
]
const MODEL_TIMEOUT_MS = 12_000

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

async function generateWithFallback(parts: GeminiContentPart[]) {
  let lastError: unknown = null

  for (const modelName of GEMINI_MODELS) {
    const startedAt = Date.now()
    try {
      console.log('Trying Gemini model:', modelName)

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
        },
      })

      const result = await Promise.race([
        model.generateContent(parts),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Gemini timeout after ${MODEL_TIMEOUT_MS}ms`)),
            MODEL_TIMEOUT_MS
          )
        ),
      ])

      console.log('Gemini model succeeded:', {
        model: modelName,
        durationMs: Date.now() - startedAt,
      })

      return result
    } catch (error) {
      const status =
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        typeof error.status === 'number'
          ? error.status
          : null

      console.warn('Gemini model unavailable:', {
        model: modelName,
        status,
        message:
          error instanceof Error
            ? error.message
            : String(error),
      })

      lastError = error

      if (status === 400 || status === 401 || status === 403) {
        throw error
      }
    }
  }

  throw lastError ?? new Error('No Gemini model was available')
}
function extractJson(text: string) {
  const cleaned = text.replace(/```json|```/g, '').trim()
  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('Resposta IA inválida')
  }

  return cleaned.slice(firstBrace, lastBrace + 1)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders,
    })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    if (!Deno.env.get('GEMINI_API_KEY')) {
      return jsonResponse({ error: 'Missing GEMINI_API_KEY' }, 500)
    }

    const { supplements, language } = await req.json()

const responseLanguage =
  language === 'pt'
    ? 'Portuguese from Portugal'
    : 'English'

const disclaimer =
  language === 'pt'
    ? 'Informação geral. Não substitui aconselhamento médico. Segue sempre a recomendação do teu profissional de saúde.'
    : 'General information only. This does not replace medical advice. Always follow the guidance of your healthcare professional.'

    if (!Array.isArray(supplements) || supplements.length === 0) {
      return jsonResponse({ error: 'supplements inválido' }, 400)
    }

    const prompt = `
Analisa esta rotina de suplementos de forma geral e educativa.

Devolve APENAS JSON válido, sem markdown.

Formato obrigatório:
{
  "summary": string,
  "positives": string[],
  "pointsToCheck": string[],
  "timingNotes": string[],
  "professionalQuestions": string[],
  "disclaimer": string
}

Dados:
${JSON.stringify(supplements, null, 2)}

Regras:
- Não dês diagnóstico.
- Não digas que a rotina está "certa" ou "errada".
- Não recomendes doses.
- Não substituas aconselhamento médico.
- Podes apontar possíveis duplicações de ingredientes.
- Podes apontar doses que parecem merecer confirmação.
- Podes comentar horários de forma geral.
- Podes explicar benefícios gerais dos ingredientes.
- Write all user-facing text in ${responseLanguage}.
- Keep all JSON property names exactly as specified.
- Máximo 5 itens por lista.
- The disclaimer must say exactly:
"${disclaimer}"
`

    const result = await generateWithFallback([prompt])
    const text = result.response.text()
    const parsed = JSON.parse(extractJson(text))

    return jsonResponse({
      summary:
        typeof parsed.summary === 'string'
          ? parsed.summary
          : '',

      positives: Array.isArray(parsed.positives)
        ? parsed.positives
        : [],

      pointsToCheck: Array.isArray(parsed.pointsToCheck)
        ? parsed.pointsToCheck
        : [],

      timingNotes: Array.isArray(parsed.timingNotes)
        ? parsed.timingNotes
        : [],

      professionalQuestions: Array.isArray(parsed.professionalQuestions)
        ? parsed.professionalQuestions
        : [],

      disclaimer:
        typeof parsed.disclaimer === 'string'
          ? parsed.disclaimer
          : disclaimer,
    })
  } catch (error) {
    console.error('REVIEW_ROUTINE_ERROR:', error)

    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno',
      },
      500
    )
  }
})