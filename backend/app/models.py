from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

PantryCategory = Literal[
    "Fruits & Vegetables",
    "Dairy",
    "Meat & Frozen",
    "Bakery",
    "Snacks",
    "Beverages",
    "Household",
    "Other",
]

MedicineCategory = Literal[
    "Pain & Fever",
    "Allergy",
    "First Aid",
    "Vitamins & Supplements",
    "Digestive",
    "Cold & Flu",
    "Prescription",
    "Other",
]

ItemType = Literal["pantry", "medicine"]
ItemStatus = Literal["active", "consumed", "wasted", "disposed"]
FreshnessLevel = Literal["fresh", "expiring_soon", "urgent", "expired", "unknown"]


class InventoryItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    item_type: ItemType = "pantry"
    category: str = "Other"
    quantity: float = Field(default=1.0, gt=0)
    unit: str = Field(default="unit", max_length=32)
    price: float = Field(default=0.0, ge=0)
    purchase_date: str
    expiry_date: Optional[str] = None
    expiry_source: Literal["detected", "estimated", "manufacturer", "manual", "unknown"] = "manual"
    dosage_info: Optional[str] = None
    low_stock_threshold: float = Field(default=1.0, ge=0)
    notes: Optional[str] = None
    merchant: Optional[str] = None
    storage_location: Optional[str] = None
    image_key: Optional[str] = None


class InventoryItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=140)
    category: Optional[str] = None
    quantity: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    purchase_date: Optional[str] = None
    expiry_date: Optional[str] = None
    expiry_source: Optional[Literal["detected", "estimated", "manufacturer", "manual", "unknown"]] = None
    dosage_info: Optional[str] = None
    low_stock_threshold: Optional[float] = Field(default=None, ge=0)
    notes: Optional[str] = None
    merchant: Optional[str] = None
    storage_location: Optional[str] = None


class InventoryActionRequest(BaseModel):
    quantity: Optional[float] = Field(default=None, gt=0)
    reason: Optional[str] = None


class ExtractedReceiptItem(BaseModel):
    temp_id: str
    name: str
    quantity: float = 1.0
    unit: str = "unit"
    price: float = 0.0
    item_type: ItemType = "pantry"
    category: str = "Other"
    estimated_expiry_date: Optional[str] = None
    expiry_source: Literal["detected", "estimated", "manufacturer", "unknown"] = "estimated"
    expiry_reason: str = ""
    confidence: float = 0.85
    name_detected: bool = True
    price_detected: bool = True
    dosage_info: Optional[str] = None


class ReceiptScanResponse(BaseModel):
    success: bool
    provider: str
    is_sample: bool = False
    merchant: Optional[str] = None
    merchant_detected: bool = False
    purchase_date: Optional[str] = None
    purchase_date_detected: bool = False
    total_amount: Optional[float] = None
    total_detected: bool = False
    raw_text: str = ""
    items: list[ExtractedReceiptItem] = []
    warnings: list[str] = []
    error: Optional[str] = None


class ReceiptTextParseRequest(BaseModel):
    raw_text: str
    filename: Optional[str] = None
    provider: Optional[str] = "tesseract-client"


class ReceiptCommitRequest(BaseModel):
    merchant: str = "Local Market"
    purchase_date: str
    total_amount: float = 0.0
    provider: str = "local"
    is_sample: bool = False
    items: list[InventoryItemCreate]


class RecipeMarkUsedRequest(BaseModel):
    recipe_id: str
    recipe_title: str
    item_ids: list[str]


class UserSignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=120)
    household_name: str = Field(default="My Household", max_length=80)


class UserLoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class SettingsUpdateRequest(BaseModel):
    profile_name: Optional[str] = None
    household_name: Optional[str] = None
    household_size: Optional[int] = Field(default=None, ge=1, le=20)
    currency: Optional[str] = None
    notify_expiring_tomorrow: Optional[bool] = None
    notify_three_days: Optional[bool] = None
    notify_expired: Optional[bool] = None
    notify_low_stock: Optional[bool] = None
    notify_medicine: Optional[bool] = None
    notify_recipes: Optional[bool] = None
    browser_notifications_enabled: Optional[bool] = None
    reminder_hour: Optional[int] = Field(default=None, ge=0, le=23)
    accent_theme: Optional[Literal["sage", "lavender", "peach"]] = None
    reduced_motion: Optional[bool] = None


class NotificationPreferenceTest(BaseModel):
    channel: str = "browser"


class ApiResponse(BaseModel):
    ok: bool = True
    data: Any = None
