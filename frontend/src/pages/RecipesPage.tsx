import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, CheckCircle2, ChefHat, Clock, ShieldCheck, Sparkles } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatCurrency } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import {
  AnimatedProgress,
  Modal,
  PageTransition,
  SkeletonCard,
  StaggerCard,
  StaggerGrid,
} from '@/components/ui/MotionPrimitives'
import { RecipeHeroIllustration } from '@/components/ui/CategoryIllustration'
import type { Recipe } from '@/types'

const RECIPE_FILTERS = [
  '15-minute',
  'Vegetarian',
  'High protein',
  'Quick snacks',
  'Breakfast',
  'Lunch',
  'Dinner',
]

export function RecipesPage() {
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)
  const [selectedFilters, setSelectedFilters] = useState<string[]>([])
  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(null)
  const [checkedSteps, setCheckedSteps] = useState<number[]>([])

  const { data, isLoading } = useQuery({
    queryKey: ['recipes', selectedFilters],
    queryFn: () => {
      const qs = selectedFilters.length ? `?filters=${encodeURIComponent(selectedFilters.join(','))}` : ''
      return apiFetch<{ recipes: Recipe[] }>(`/recipes${qs}`)
    },
  })

  const markUsedMutation = useMutation({
    mutationFn: (recipe: Recipe) =>
      apiFetch<{ used_count: number; saved_amount: number }>('/recipes/mark-used', {
        method: 'POST',
        body: JSON.stringify({
          recipe_id: recipe.id,
          recipe_title: recipe.title,
          item_ids: recipe.matched_items.map((m) => m.id),
        }),
      }),
    onSuccess: (res, recipe) => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      setActiveRecipe(null)
      pushToast({
        title: `Marked ${res.used_count} ingredient(s) used for ${recipe.title}`,
        description: `Saved ${formatCurrency(res.saved_amount)} before expiry!`,
      })
    },
  })

  const toggleFilter = (flt: string) => {
    setSelectedFilters((prev) =>
      prev.includes(flt) ? prev.filter((f) => f !== flt) : [...prev, flt],
    )
  }

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((s) => s !== idx) : [...prev, idx],
    )
  }

  const recipes = data?.recipes ?? []

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Smart Recipes</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Rescue meals prioritized around ingredients approaching expiry.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl border border-[#C8DAC3] bg-[#E4EDE2]/60 px-3.5 py-2 text-xs font-semibold text-[#3F5D3A]">
          <ShieldCheck className="h-4 w-4" />
          Only fresh & expiring-soon foods matched (expired items excluded)
        </div>
      </div>

      {/* Filter Pills */}
      <div className="rounded-[20px] border border-[#EAE6DD] bg-white p-4 shadow-card flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#858A83] mr-2">Filters:</span>
        {RECIPE_FILTERS.map((flt) => {
          const active = selectedFilters.includes(flt)
          return (
            <motion.button
              key={flt}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => toggleFilter(flt)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                active
                  ? 'bg-[#30352F] text-white shadow-sm'
                  : 'bg-[#F3F0E9] text-[#5E635C] hover:bg-[#EAE5DA]',
              )}
            >
              {flt === '15-minute' ? '15-minute recipes' : flt}
            </motion.button>
          )
        })}
        {selectedFilters.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedFilters([])}
            className="ml-auto text-xs font-semibold text-[#858A83] hover:text-[#30352F]"
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} className="h-72" />
          ))}
        </div>
      ) : recipes.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#DFDAD0] bg-white p-12 text-center">
          <ChefHat className="mx-auto h-10 w-10 text-[#A8BFA3]" />
          <p className="mt-3 text-base font-bold text-[#30352F]">No recipes match those filters</p>
          <p className="mt-1 text-sm text-[#858A83]">Try clearing a filter pill to view all rescue suggestions.</p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {recipes.map((recipe) => (
              <StaggerCard
                key={recipe.id}
                onClick={() => {
                  setCheckedSteps([])
                  setActiveRecipe(recipe)
                }}
                className="cursor-pointer rounded-[20px] border border-[#EAE6DD] bg-white shadow-card hover:shadow-soft transition-shadow flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <RecipeHeroIllustration
                    theme={recipe.image_theme}
                    title={recipe.title}
                    recipeId={recipe.id}
                  />
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#858A83]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#6D8C67]" /> {recipe.prep_time_minutes} min
                      </span>
                      <span>·</span>
                      <span>{recipe.difficulty}</span>
                      {recipe.urgent_count > 0 && (
                        <span className="ml-auto rounded-full bg-[#FCECE6] px-2.5 py-0.5 text-[10px] font-bold text-[#9F4B32]">
                          Uses {recipe.urgent_count} urgent item(s)
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-bold text-[#30352F] leading-snug">{recipe.title}</h3>

                    <div className="mt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#858A83]">
                        Matched from your pantry ({recipe.matched_items.length})
                      </p>
                      {recipe.matched_items.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {recipe.matched_items.map((mi) => (
                            <span
                              key={mi.id}
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                mi.days_remaining !== null && mi.days_remaining <= 3
                                  ? 'bg-[#FCECE6] text-[#9F4B32]'
                                  : 'bg-[#E4EDE2] text-[#3F5D3A]',
                              )}
                            >
                              {mi.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-[#858A83]">Requires fresh pantry staples</p>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="px-5 pb-5 pt-3 border-t border-[#F3F0E9] flex items-center justify-between gap-2"
                >
                  <div className="text-xs font-bold text-[#3F5D3A]">
                    Saves {formatCurrency(recipe.estimated_money_saved)}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      setCheckedSteps([])
                      setActiveRecipe(recipe)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#30352F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3f463e]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#A8BFA3]" />
                    Cook Recipe
                  </motion.button>
                </div>
              </StaggerCard>
            ))}
          </AnimatePresence>
        </StaggerGrid>
      )}

      <Modal
        open={!!activeRecipe}
        onClose={() => setActiveRecipe(null)}
        title={activeRecipe?.title || ''}
        subtitle={
          activeRecipe
            ? `${activeRecipe.prep_time_minutes} mins · ${activeRecipe.difficulty} · Estimated savings ${formatCurrency(activeRecipe.estimated_money_saved)}`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {activeRecipe && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#FAF9F6] border border-[#F3F0E9] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#858A83]">Cooking Progress</span>
                <span className="text-[#557A4E]">
                  {checkedSteps.length} / {activeRecipe.steps.length} steps
                </span>
              </div>
              <AnimatedProgress value={checkedSteps.length} max={activeRecipe.steps.length} />
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#858A83]">
                Pantry Ingredients to Use
              </h4>
              <div className="mt-2 space-y-1.5">
                {activeRecipe.matched_items.length === 0 ? (
                  <p className="text-xs text-[#858A83]">No active pantry matches currently in stock.</p>
                ) : (
                  activeRecipe.matched_items.map((mi) => (
                    <div
                      key={mi.id}
                      className="flex items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#30352F]">
                        {mi.name} ({mi.quantity} {mi.unit})
                      </span>
                      <span className="font-bold text-[#3F5D3A]">{formatCurrency(mi.price)}</span>
                    </div>
                  ))
                )}
              </div>
              <p className="mt-2 text-xs text-[#858A83]">
                Staples: {activeRecipe.pantry_staples.join(', ')}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#858A83]">
                Step-by-Step Instructions (Click to check off)
              </h4>
              <ol className="mt-2 space-y-2">
                {activeRecipe.steps.map((step, i) => {
                  const done = checkedSteps.includes(i)
                  return (
                    <motion.li
                      key={i}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => toggleStep(i)}
                      className={cn(
                        'cursor-pointer flex items-start gap-3 rounded-2xl border p-3 text-sm transition-colors',
                        done
                          ? 'border-[#C8DAC3] bg-[#E4EDE2]/40 text-[#858A83] line-through'
                          : 'border-[#F3F0E9] bg-white text-[#30352F] hover:bg-[#FAF9F6]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                          done ? 'bg-[#6D8C67] text-white' : 'bg-[#E4EDE2] text-[#3F5D3A]',
                        )}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </motion.li>
                  )
                })}
              </ol>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F3F0E9]">
              <button
                type="button"
                onClick={() => setActiveRecipe(null)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#858A83] hover:bg-[#F3F0E9]"
              >
                Close
              </button>
              {activeRecipe.matched_items.length > 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={markUsedMutation.isPending}
                  onClick={() => markUsedMutation.mutate(activeRecipe)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#30352F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3f463e]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#A8BFA3]" />
                  {markUsedMutation.isPending ? 'Updating...' : 'Mark Ingredients as Used'}
                </motion.button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
