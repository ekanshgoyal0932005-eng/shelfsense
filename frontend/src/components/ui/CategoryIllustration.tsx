import { useState } from 'react'
import { motion } from 'framer-motion'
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

const CATEGORY_VISUALS: Record<string, { bg: string; iconColor: string; Icon: typeof Apple; image: string }> = {
  'Fruits & Vegetables': {
    bg: 'bg-[#E4EDE2]',
    iconColor: 'text-[#557A4E]',
    Icon: Apple,
    image: '/images/produce.jpg',
  },
  Dairy: {
    bg: 'bg-[#FBF6E2]',
    iconColor: 'text-[#9E8225]',
    Icon: Milk,
    image: '/images/dairy-bakery.jpg',
  },
  'Meat & Frozen': {
    bg: 'bg-[#FCECE6]',
    iconColor: 'text-[#BA6247]',
    Icon: Beef,
    image: '/images/meat-frozen.jpg',
  },
  Bakery: {
    bg: 'bg-[#F8EBD8]',
    iconColor: 'text-[#9F6A31]',
    Icon: Croissant,
    image: '/images/sourdough.jpg',
  },
  Snacks: {
    bg: 'bg-[#EFEBF9]',
    iconColor: 'text-[#7362AB]',
    Icon: Cookie,
    image: '/images/beverages-snacks.jpg',
  },
  Beverages: {
    bg: 'bg-[#E5F0F5]',
    iconColor: 'text-[#4B7991]',
    Icon: CupSoda,
    image: '/images/beverages-snacks.jpg',
  },
  Household: {
    bg: 'bg-[#ECEAE4]',
    iconColor: 'text-[#6A6E67]',
    Icon: Sparkles,
    image: '/images/dish-soap.jpg',
  },
  Other: {
    bg: 'bg-[#F3F0E9]',
    iconColor: 'text-[#6D726B]',
    Icon: Package,
    image: '/images/produce.jpg',
  },
  'Pain & Fever': {
    bg: 'bg-[#FCECE6]',
    iconColor: 'text-[#BA6247]',
    Icon: Pill,
    image: '/images/medicine-cabinet.jpg',
  },
  Allergy: {
    bg: 'bg-[#EFEBF9]',
    iconColor: 'text-[#7362AB]',
    Icon: ShieldPlus,
    image: '/images/medicine-cabinet.jpg',
  },
  'First Aid': {
    bg: 'bg-[#FBEAE7]',
    iconColor: 'text-[#B84A39]',
    Icon: Stethoscope,
    image: '/images/medicine-cabinet.jpg',
  },
  'Vitamins & Supplements': {
    bg: 'bg-[#FBF6E2]',
    iconColor: 'text-[#9E8225]',
    Icon: Sparkles,
    image: '/images/medicine-cabinet.jpg',
  },
  Digestive: {
    bg: 'bg-[#E4EDE2]',
    iconColor: 'text-[#557A4E]',
    Icon: Pill,
    image: '/images/medicine-cabinet.jpg',
  },
  'Cold & Flu': {
    bg: 'bg-[#E5F0F5]',
    iconColor: 'text-[#4B7991]',
    Icon: Pill,
    image: '/images/medicine-cabinet.jpg',
  },
  Prescription: {
    bg: 'bg-[#EFEBF9]',
    iconColor: 'text-[#64539E]',
    Icon: Pill,
    image: '/images/medicine-cabinet.jpg',
  },
}

export function getCategoryImage(
  category: string,
  itemType: 'pantry' | 'medicine' = 'pantry',
  itemName = '',
): string {
  if (itemType === 'medicine') {
    return '/images/medicine-cabinet.jpg'
  }
  const lower = itemName.toLowerCase()
  if (lower.includes('strawberr') || lower.includes('berry') || lower.includes('berries')) {
    return '/images/strawberries.jpg'
  }
  if (lower.includes('tomato')) {
    return '/images/tomatoes.jpg'
  }
  if (lower.includes('sourdough') || lower.includes('bread') || lower.includes('loaf') || lower.includes('bun')) {
    return '/images/sourdough.jpg'
  }
  if (lower.includes('yogurt') || lower.includes('curd') || lower.includes('kefir')) {
    return '/images/yogurt.jpg'
  }
  if (lower.includes('egg')) {
    return '/images/eggs.jpg'
  }
  if (lower.includes('soap') || lower.includes('clean') || lower.includes('detergent')) {
    return '/images/dish-soap.jpg'
  }
  if (lower.includes('chicken') || lower.includes('salmon') || lower.includes('fish') || lower.includes('meat')) {
    return '/images/meat-frozen.jpg'
  }
  if (lower.includes('oat') || lower.includes('milk') || lower.includes('almond')) {
    return '/images/beverages-snacks.jpg'
  }
  if (lower.includes('cheddar') || lower.includes('cheese') || lower.includes('butter')) {
    return '/images/dairy-bakery.jpg'
  }

  const visual = CATEGORY_VISUALS[category] || CATEGORY_VISUALS['Other']
  return visual.image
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
  const visual =
    CATEGORY_VISUALS[category] ||
    (itemType === 'medicine' ? CATEGORY_VISUALS['Prescription'] : CATEGORY_VISUALS['Other'])
  const Icon = visual.Icon
  const boxSize =
    size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-11 w-11 rounded-2xl'
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center border border-white/80 shadow-sm',
        boxSize,
        visual.bg,
      )}
    >
      <Icon className={cn(iconSize, visual.iconColor)} strokeWidth={1.9} />
    </div>
  )
}

export function ProductCardBanner({
  name,
  category,
  itemType = 'pantry',
  badge,
}: {
  name: string
  category: string
  itemType?: 'pantry' | 'medicine'
  badge?: React.ReactNode
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const src = getCategoryImage(category, itemType, name)
  const visual =
    CATEGORY_VISUALS[category] ||
    (itemType === 'medicine' ? CATEGORY_VISUALS['Prescription'] : CATEGORY_VISUALS['Other'])
  const Icon = visual.Icon

  return (
    <div className={cn('group relative h-36 w-full overflow-hidden rounded-t-[20px]', visual.bg)}>
      {!imgFailed ? (
        <motion.img
          src={src}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon className={cn('h-10 w-10', visual.iconColor)} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B302A]/40 via-[#2B302A]/5 to-transparent" />
      <div className="absolute left-3 bottom-2.5 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#2B302A] shadow-sm backdrop-blur-md">
        <Icon className={cn('h-3 w-3', visual.iconColor)} />
        {category}
      </div>
      {badge && <div className="absolute right-3 top-2.5">{badge}</div>}
    </div>
  )
}

export function RecipeHeroIllustration({
  theme,
  title,
  recipeId,
}: {
  theme: 'sage' | 'lavender' | 'peach' | 'sun'
  title: string
  recipeId?: string
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const recipeImages: Record<string, string> = {
    'rec-spinach-egg-toast': '/images/recipe-hero.jpg',
    'rec-berry-yogurt-parfait': '/images/yogurt.jpg',
    'rec-garlic-chicken-skillet': '/images/meat-frozen.jpg',
    'rec-oat-latte-chia': '/images/strawberries.jpg',
    'rec-cheddar-tomato-melt': '/images/sourdough.jpg',
    'rec-salmon-avocado-bowl': '/images/meat-frozen.jpg',
    'rec-smoothie-rescue': '/images/produce.jpg',
  }
  const src = (recipeId && recipeImages[recipeId]) || '/images/recipe-hero.jpg'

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
        'group relative h-44 w-full overflow-hidden rounded-t-[20px] bg-gradient-to-br flex items-end justify-between',
        gradients[theme] || gradients.sage,
      )}
      aria-label={title}
    >
      {!imgFailed && (
        <img
          src={src}
          alt={title}
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B302A]/45 via-[#2B302A]/5 to-transparent" />
      <div className="relative z-10 m-3.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 shadow-sm backdrop-blur-md">
        <UtensilsCrossed className={cn('h-5 w-5', ringColors[theme] || ringColors.sage)} />
      </div>
      <span className="relative z-10 m-3.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#2B302A] shadow-sm backdrop-blur-md">
        Zero-Waste Match
      </span>
    </div>
  )
}
