from typing import Any, Optional
from app.services.expiry import compute_freshness


RECIPE_CATALOG: list[dict[str, Any]] = [
    {
        "id": "rec-spinach-egg-toast",
        "title": "Wilted Spinach & Herb Sourdough Toast",
        "prep_time_minutes": 12,
        "difficulty": "Easy",
        "tags": ["15-minute", "Vegetarian", "High protein", "Breakfast", "Lunch"],
        "keywords": ["spinach", "egg", "eggs", "sourdough", "bread", "butter", "cheese", "tomato"],
        "image_theme": "sage",
        "steps": [
            "Heat olive oil or butter in a non-stick skillet over medium heat.",
            "Toss in fresh spinach until wilted (~90 seconds), season with salt and cracked pepper.",
            "Crack or scramble eggs into the pan until just set.",
            "Toast sourdough slices and pile the warm greens and eggs on top.",
        ],
        "pantry_staples": ["Olive oil", "Sea salt", "Black pepper"],
    },
    {
        "id": "rec-berry-yogurt-parfait",
        "title": "Honey Berry & Greek Yogurt Crunch Bowl",
        "prep_time_minutes": 5,
        "difficulty": "Easy",
        "tags": ["15-minute", "Vegetarian", "High protein", "Quick snacks", "Breakfast"],
        "keywords": ["yogurt", "greek", "strawberry", "strawberries", "blueberry", "berries", "banana", "granola", "oat"],
        "image_theme": "lavender",
        "steps": [
            "Rinse berries gently and slice larger strawberries or banana.",
            "Spoon chilled Greek yogurt into a shallow bowl.",
            "Layer fruit over the yogurt and finish with granola or toasted oats.",
        ],
        "pantry_staples": ["Honey or maple drizzle", "Cinnamon"],
    },
    {
        "id": "rec-garlic-chicken-skillet",
        "title": "15-Minute Lemon Herb Chicken & Greens",
        "prep_time_minutes": 15,
        "difficulty": "Medium",
        "tags": ["15-minute", "High protein", "Dinner", "Lunch"],
        "keywords": ["chicken", "spinach", "lemon", "garlic", "broccoli", "pepper", "butter", "tomato"],
        "image_theme": "peach",
        "steps": [
            "Slice chicken into thin strips and season with salt, pepper, and garlic.",
            "Sear chicken in a hot skillet for 5–6 minutes until golden and cooked through.",
            "Fold in expiring greens or broccoli florets for 2 minutes with a squeeze of lemon.",
        ],
        "pantry_staples": ["Olive oil", "Garlic powder", "Salt & pepper"],
    },
    {
        "id": "rec-oat-latte-chia",
        "title": "Overnight Oat Milk Berry Chia Jar",
        "prep_time_minutes": 10,
        "difficulty": "Easy",
        "tags": ["15-minute", "Vegetarian", "Breakfast", "Quick snacks"],
        "keywords": ["oat milk", "milk", "almond milk", "berries", "strawberry", "blueberry", "yogurt", "banana"],
        "image_theme": "sun",
        "steps": [
            "Whisk oat milk (or dairy milk) with rolled oats and a spoonful of yogurt.",
            "Fold in chopped berries or sliced banana.",
            "Chill for at least 2 hours or enjoy immediately as warm porridge.",
        ],
        "pantry_staples": ["Rolled oats", "Vanilla extract"],
    },
    {
        "id": "rec-cheddar-tomato-melt",
        "title": "Crispy Sourdough Tomato & Cheddar Melt",
        "prep_time_minutes": 10,
        "difficulty": "Easy",
        "tags": ["15-minute", "Vegetarian", "Lunch", "Quick snacks", "Dinner"],
        "keywords": ["bread", "sourdough", "bagel", "cheese", "cheddar", "mozzarella", "tomato", "spinach", "butter"],
        "image_theme": "peach",
        "steps": [
            "Layer sliced cheddar or mozzarella with ripe tomato and spinach between sourdough slices.",
            "Lightly butter the outer bread and toast in a skillet 3 minutes per side until golden.",
            "Slice diagonally and serve warm.",
        ],
        "pantry_staples": ["Pinch of oregano", "Black pepper"],
    },
    {
        "id": "rec-salmon-avocado-bowl",
        "title": "Seared Salmon & Crisp Avocado Rice Bowl",
        "prep_time_minutes": 15,
        "difficulty": "Medium",
        "tags": ["15-minute", "High protein", "Lunch", "Dinner"],
        "keywords": ["salmon", "fish", "avocado", "cucumber", "spinach", "lemon", "carrot"],
        "image_theme": "sage",
        "steps": [
            "Pan-sear salmon fillet skin-side down for 4 minutes, flip for 2–3 minutes.",
            "Slice avocado, cucumber, and carrots thinly.",
            "Arrange over warm rice or greens with a drizzle of soy or lemon.",
        ],
        "pantry_staples": ["Steamed rice", "Soy sauce or lemon"],
    },
    {
        "id": "rec-smoothie-rescue",
        "title": "Zero-Waste Green & Berry Rescue Smoothie",
        "prep_time_minutes": 5,
        "difficulty": "Easy",
        "tags": ["15-minute", "Vegetarian", "Quick snacks", "Breakfast"],
        "keywords": ["spinach", "kale", "banana", "berry", "berries", "strawberry", "yogurt", "milk", "oat milk", "juice"],
        "image_theme": "lavender",
        "steps": [
            "Add milk or yogurt to the blender first.",
            "Toss in soft berries, banana, and a handful of leafy greens.",
            "Blend 40 seconds until silky smooth.",
        ],
        "pantry_staples": ["Ice cubes"],
    },
]


class RecipeService:
    """Generates safe, non-expired recipes matched to pantry items approaching expiry."""

    def generate_recipes(
        self,
        items: list[dict[str, Any]],
        filters: Optional[list[str]] = None,
    ) -> list[dict[str, Any]]:
        # Safety: strictly exclude medicines and expired/non-active items!
        safe_pantry: list[dict[str, Any]] = []
        for item in items:
            if item.get("item_type") != "pantry" or item.get("status") != "active":
                continue
            freshness = compute_freshness(item.get("expiry_date"))
            days_left = freshness["days_remaining"]
            if days_left is not None and days_left < 0:
                continue  # Never suggest expired items!
            enriched = {**item, **freshness}
            safe_pantry.append(enriched)

        results: list[dict[str, Any]] = []
        active_filters = [f.lower() for f in (filters or []) if f]

        for template in RECIPE_CATALOG:
            if active_filters:
                template_tags_lower = [t.lower() for t in template["tags"]]
                if not all(
                    any(flt in tag or tag in flt for tag in template_tags_lower)
                    for flt in active_filters
                ):
                    continue

            matched_items: list[dict[str, Any]] = []
            for item in safe_pantry:
                name_lower = item["name"].lower()
                if any(kw in name_lower for kw in template["keywords"]):
                    matched_items.append(item)

            # Sort matched items by urgency (soonest expiry first)
            matched_items.sort(
                key=lambda x: x["days_remaining"] if x["days_remaining"] is not None else 999
            )

            urgent_matches = [
                i for i in matched_items
                if i["days_remaining"] is not None and i["days_remaining"] <= 5
            ]

            estimated_savings = round(
                sum(float(i.get("price") or 0.0) for i in matched_items), 2
            )

            score = len(urgent_matches) * 3 + len(matched_items)

            results.append(
                {
                    "id": template["id"],
                    "title": template["title"],
                    "prep_time_minutes": template["prep_time_minutes"],
                    "difficulty": template["difficulty"],
                    "tags": template["tags"],
                    "image_theme": template["image_theme"],
                    "steps": template["steps"],
                    "pantry_staples": template["pantry_staples"],
                    "matched_items": [
                        {
                            "id": i["id"],
                            "name": i["name"],
                            "quantity": i["quantity"],
                            "unit": i["unit"],
                            "price": round(float(i.get("price") or 0.0), 2),
                            "days_remaining": i["days_remaining"],
                            "freshness": i["freshness"],
                        }
                        for i in matched_items
                    ],
                    "urgent_count": len(urgent_matches),
                    "estimated_money_saved": estimated_savings,
                    "match_score": score,
                }
            )

        results.sort(key=lambda r: (r["match_score"], r["estimated_money_saved"]), reverse=True)
        return results


recipe_service = RecipeService()
