import {
  Apple,
  Beef,
  Cookie,
  Croissant,
  CupSoda,
  Milk,
  Package,
  Pill,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const CATEGORY_VISUALS: Record<string, { bg: string; iconColor: string; Icon: typeof Apple }> = {
  'Fruits & Vegetables': { bg: 'bg-[#E4EDE2]', iconColor: 'text-[#557A4E]', Icon: Apple },
  Dairy: { bg: 'bg-[#FBF6E2]', iconColor: 'text-[#9E8225]', Icon: Milk },
  'Meat & Frozen': { bg: 'bg-[#FCECE6]', iconColor: 'text-[#BA6247]', Icon: Beef },
  Bakery: { bg: 'bg-[#F8EBD8]', iconColor: 'text-[#9F6A31]', Icon: Croissant },
  Snacks: { bg: 'bg-[#EFEBF9]', iconColor: 'text-[#7362AB]', Icon: Cookie },
  Beverages: { bg: 'bg-[#E5F0F5]', iconColor: 'text-[#4B7991]', Icon: CupSoda },
  Household: { bg: 'bg-[#ECEAE4]', iconColor: 'text-[#6A6E67]', Icon: Sparkles },
  Other: { bg: 'bg-[#F3F0E9]', iconColor: 'text-[#6D726B]', Icon: Package },
  // Medicine categories
  'Pain & Fever': { bg: 'bg-[#FCECE6]', iconColor: 'text-[#BA6247]', Icon: Pill },
  Allergy: { bg: 'bg-[#EFEBF9]', iconColor: 'text-[#7362AB]', Icon: ShieldPlus },
  'First Aid': { bg: 'bg-[#FBEAE7]', iconColor: 'text-[#B84A39]', Icon: Stethoscope },
  'Vitamins & Supplements': { bg: 'bg-[#FBF6E2]', iconColor: 'text-[#9E8225]', Icon: Sparkles },
  Digestive: { bg: 'bg-[#E4EDE2]', iconColor: 'text-[#557A4E]', Icon: Pill },
  'Cold & Flu': { bg: 'bg-[#E5F0F5]', iconColor: 'text-[#4B7991]', Icon: Pill },
  Prescription: { bg: 'bg-[#EFEBF9]', iconColor: 'text-[#64539E]', Icon: Pill },
}

export function CategoryIllustration({
  category,
  itemType = 'pantry',
  size = 'md',
}: {
  category: string
  itemType?: 'pantry' | 'medicine'
  size?: 'sm' | 'md' | 'lg'
}) {
  const visual = CATEGORY_VISUALS[category] || (itemType === 'medicine' ? CATEGORY_VISUALS['Prescription'] : CATEGORY_VISUALS['Other'])
  const Icon = visual.Icon
  const boxSize = size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-11 w-11 rounded-2xl'
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'

  return (
    <div className={cn('relative flex shrink-0 items-center justify-center border border-white/80 shadow-sm', boxSize, visual.bg)}>
      <Icon className={cn(iconSize, visual.iconColor)} strokeWidth={1.9} />
    </div>
  )
}

export function RecipeHeroIllustration({
  theme,
  title,
}: {
  theme: 'sage' | 'lavender' | 'peach' | 'sun'
  title: string
}) {
  const gradients: Record<string, string> = {
    sage: 'from-[#E4EDE2] via-[#EFF5ED] to-[#FAF9F6]',
    lavender: 'from-[#EFEBF9] via-[#F5F2FC] to-[#FAF9F6]',
    peach: 'from-[#FCECE6] via-[#FDF3EF] to-[#FAF9F6]',
    sun: 'from-[#FBF6E2] via-[#FDF9EC] to-[#FAF9F6]',
  }
  const ringColors: Record<string, string> = {
    sage: 'text-[#6D8C67]',
    lavender: 'text-[#7968B0]',
    peach: 'text-[#C9755A]',
    sun: 'text-[#A68B2E]',
  }

  return (
    <div
      className={cn(
        'relative h-36 w-full overflow-hidden rounded-t-[19px] bg-gradient-to-br p-4 flex items-end justify-between',
        gradients[theme] || gradients.sage,
      )}
      aria-label={title}
    >
      <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/50 blur-[1px]" />
      <div className="absolute right-10 top-6 h-12 w-12 rounded-full bg-white/60" />
      <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 shadow-sm">
        <UtensilsCrossed className={cn('h-6 w-6', ringColors[theme] || ringColors.sage)} />
      </div>
      <span className="relative z-10 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#30352F] shadow-sm">
        Zero-Waste Match
      </span>
    </div>
  )
}
