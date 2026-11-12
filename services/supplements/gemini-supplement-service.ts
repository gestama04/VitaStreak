import { supabase } from '../../supabase-config'
import { SupplementAnalysisResult } from '../../types/supplements/supplement'
import { i18n } from '@/i18n'
import { withTimeout } from '../../utils/withTimeout'

export async function analyzeSupplementLabel(
  imageBase64: string
): Promise<SupplementAnalysisResult> {
  if (!imageBase64.trim()) {
    throw new Error('Imagem em falta')
  }

  const { data, error } = await withTimeout(
    supabase.functions.invoke('analyze-supplement-label', {
      body: {
        imageBase64,
        language: i18n.locale === 'pt' ? 'pt' : 'en',
      },
    }),
    45000,
    'A análise da imagem demorou demasiado tempo'
  )

  if (error) {
    console.error('Erro ao analisar suplemento:', error)
    throw error
  }

  if (!data || typeof data !== 'object') {
    throw new Error('A análise da imagem devolveu uma resposta inválida')
  }

  return data as SupplementAnalysisResult
}