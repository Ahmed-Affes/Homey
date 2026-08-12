'use client'

import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { MealPlannerView } from '@/components/meals/MealPlannerView'
import { useTranslation } from '@/components/providers/I18nProvider'

export default function MealsPage() {
  const { t } = useTranslation()

  return (
    <PageTransition>
      <div className="space-y-5">
        <PageHeader
          badge={t('meals.badge')}
          title={t('meals.title')}
          description={t('meals.description')}
        />
        <MealPlannerView />
      </div>
    </PageTransition>
  )
}
