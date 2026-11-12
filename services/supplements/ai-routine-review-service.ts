import { supabase } from '../../supabase-config'
import { Supplement } from '../../types/supplements/supplement'
import { i18n, t } from '@/i18n'
import { withTimeout } from '../../utils/withTimeout'

export type AIRoutineReview = {
  summary: string
  positives: string[]
  pointsToCheck: string[]
  timingNotes: string[]
  professionalQuestions: string[]
  disclaimer: string
}

export async function reviewSupplementRoutine(
  supplements: Supplement[]
): Promise<AIRoutineReview> {
  const compactSupplements = supplements.slice(0, 40).map((item) => ({
    name: item.name,
    brand: item.brand,
    mainIngredient: item.main_ingredient,
    dosageAmount: item.dosage_amount,
    dosageUnit: item.dosage_unit,
    servingSize: item.serving_size,
    activeIngredients: item.active_ingredients,
    reminderTimes: item.reminder_times,
    reminderTime: item.reminder_time,
    frequencyType: item.frequency_type,
    daysOfWeek: item.days_of_week,
    instructionsFromLabel: item.instructions_from_label,
  }))

  const { data, error } = await withTimeout(
    supabase.functions.invoke('review-supplement-routine', {
      body: {
        supplements: compactSupplements,
        language: i18n.locale === 'pt' ? 'pt' : 'en',
      },
    }),
    45000,
    'A análise da rotina demorou demasiado tempo'
  )

  if (error) {
    console.error('Erro IA rotina:', error)
    throw error
  }

  if (!data || typeof data !== 'object' || typeof data.summary !== 'string') {
    throw new Error(t('vitaStreakAI.analysisError'))
  }

  return {
    summary: data.summary,
    positives: Array.isArray(data.positives) ? data.positives : [],
    pointsToCheck: Array.isArray(data.pointsToCheck) ? data.pointsToCheck : [],
    timingNotes: Array.isArray(data.timingNotes) ? data.timingNotes : [],
    professionalQuestions: Array.isArray(data.professionalQuestions)
      ? data.professionalQuestions
      : [],
    disclaimer: data.disclaimer ?? t('addSupplement.medicalDisclaimer'),
  }
}