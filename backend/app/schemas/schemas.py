from typing import Optional
from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    sku: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=100)
    colour: str = Field(..., min_length=1, max_length=60)
    size: str = Field(..., min_length=1, max_length=30)
    unit_price: float = Field(..., gt=0)
    stock_on_hand: int = Field(default=0, ge=0)
    reserved_quantity: int = Field(default=0, ge=0)
    supplier_lead_days: int = Field(default=3, ge=0)
    active: bool = True


class ProductUpdate(BaseModel):
    sku: Optional[str] = Field(default=None, min_length=1, max_length=64)
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    colour: Optional[str] = Field(default=None, min_length=1, max_length=60)
    size: Optional[str] = Field(default=None, min_length=1, max_length=30)
    unit_price: Optional[float] = Field(default=None, gt=0)
    stock_on_hand: Optional[int] = Field(default=None, ge=0)
    reserved_quantity: Optional[int] = Field(default=None, ge=0)
    supplier_lead_days: Optional[int] = Field(default=None, ge=0)
    active: Optional[bool] = None


class ExtractedOrderIntent(BaseModel):
    customer_name: Optional[str] = None
    product_name: Optional[str] = None
    product_category: Optional[str] = None
    colour: Optional[str] = None
    size: Optional[str] = None
    quantity: Optional[int] = None
    requested_delivery_date: Optional[str] = None
    language: str = "en"
    special_instructions: Optional[str] = None
    missing_fields: list[str] = Field(default_factory=list)
    clarifying_question: Optional[str] = None


class AgentIntakeRequest(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    message: str = Field(..., min_length=1)


class ApprovalDecisionRequest(BaseModel):
    edited_quantity: Optional[int] = Field(default=None, gt=0)
    edited_product_id: Optional[int] = None
    edited_delivery_date: Optional[str] = None
    edited_discount: Optional[float] = Field(default=None, ge=0)
    notes: Optional[str] = None
