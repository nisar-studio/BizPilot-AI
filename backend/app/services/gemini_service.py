from datetime import date, timedelta
import json
import re
from typing import Optional

from app.config import get_gemini_api_key, get_gemini_model
from app.schemas.schemas import ExtractedOrderIntent

# Multilingual dictionaries for deterministic MOCK_DEMO fallback parsing
_COLOUR_MAP = {
    "blue": "Blue",
    "navy": "Navy Blue",
    "sky blue": "Sky Blue",
    "neela": "Blue",
    "neeli": "Blue",
    "ನೀಲಿ": "Blue",
    "नीला": "Blue",
    "नीले": "Blue",
    "नीली": "Blue",
    "red": "Red",
    "laal": "Red",
    "lal": "Red",
    "kempu": "Red",
    "ಕೆಂಪು": "Red",
    "लाल": "Red",
    "maroon": "Maroon",
    "white": "White",
    "safed": "White",
    "bili": "White",
    "ಬಿಳಿ": "White",
    "सफेद": "White",
    "black": "Black",
    "kala": "Black",
    "kaala": "Black",
    "kappu": "Black",
    "ಕಪ್ಪು": "Black",
    "काला": "Black",
    "green": "Green",
    "hara": "Green",
    "hasiru": "Green",
    "ಹಸಿರು": "Green",
    "हरा": "Green",
    "olive": "Olive",
    "yellow": "Yellow",
    "peela": "Yellow",
    "haladi": "Yellow",
    "ಹಳದಿ": "Yellow",
    "पीला": "Yellow",
    "pink": "Pink",
    "gulabi": "Pink",
    "ಗುಲಾಬಿ": "Pink",
    "गुलाबी": "Pink",
    "cream": "Cream",
    "beige": "Beige",
    "gold": "Gold",
    "golden": "Gold",
    "grey": "Grey",
    "gray": "Grey",
}

_PRODUCT_PATTERNS = [
    (r"(?:cotton\s+shirts?|cotton\s+shirt)", "Cotton Shirt", "Shirts"),
    (r"(?:linen\s+shirts?|linen\s+shirt)", "Linen Shirt", "Shirts"),
    (r"(?:formal\s+shirts?|formal\s+shirt)", "Formal Shirt", "Shirts"),
    (r"(?:shirts?|ಶರ್ಟ್|ಶರ್ಟು|शर्ट)", "Shirt", "Shirts"),
    (r"(?:silk\s+sarees?|silk\s+sari|kanchipuram\s+sarees?|kanjeevaram)", "Silk Saree", "Sarees"),
    (r"(?:cotton\s+sarees?|cotton\s+sari)", "Cotton Saree", "Sarees"),
    (r"(?:sarees?|saris?|ಸೀರೆ|साड़ी|साडी)", "Saree", "Sarees"),
    (r"(?:kurta\s+sets?|kurta\s+set)", "Kurta Set", "Kurtas"),
    (r"(?:kurtas?|kurtis?|ಕುರ್ತಾ|ಕುರ್ತಿ|कुर्ता|कुर्ती)", "Kurta", "Kurtas"),
    (r"(?:trousers?|pants?|chinos?|ಪ್ಯಾಂಟ್|पैंट)", "Trouser", "Trousers"),
    (r"(?:dupattas?|dupatta|ದುಪಟ್ಟಾ|दुपट्टा)", "Dupatta", "Dupattas"),
    (r"(?:lehengas?|lehenga|ಲೆಹೆಂಗಾ|लहंगा)", "Lehenga", "Ethnic Wear"),
    (r"(?:blouses?|blouse|ಬ್ಲೌಸ್|ब्लाउज)", "Blouse", "Blouses"),
]

_EN_WORD_NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "eight": 8,
    "ten": 10,
    "twelve": 12,
    "fifteen": 15,
    "twenty five": 25,
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
}

_INDIC_WORD_NUMBERS = {
    "ek": 1, "ondu": 1,
    "do": 2, "eradu": 2,
    "teen": 3, "mooru": 3,
    "chaar": 4, "naalku": 4,
    "paanch": 5, "aidu": 5,
    "chhah": 6, "aaru": 6,
    "aath": 8, "entu": 8,
    "das": 10, "hattu": 10,
    "baara": 12, "hanneradu": 12,
    "pandrah": 15, "hadinaidu": 15,
    "pachees": 25, "ippattaidu": 25,
    "bees": 20, "ippattu": 20,
    "tees": 30, "muvattu": 30,
    "chaalees": 40, "nalavattu": 40,
    "pachaas": 50, "aivattu": 50,
}

_WEEKDAY_MAP = {
    "monday": 0, "somvar": 0, "somavara": 0, "ಸೋಮವಾರ": 0, "सोमवार": 0,
    "tuesday": 1, "mangalvar": 1, "mangalavara": 1, "ಮಂಗಳವಾರ": 1, "मंगलवार": 1,
    "wednesday": 2, "budhvar": 2, "budhavara": 2, "ಬುಧವಾರ": 2, "बुधवार": 2,
    "thursday": 3, "guruvar": 3, "guruvara": 3, "ಗುರುವಾರ": 3, "गुरुवार": 3,
    "friday": 4, "shukravar": 4, "shukravara": 4, "ಶುಕ್ರವಾರ": 4, "शुक्रवार": 4,
    "saturday": 5, "shanivar": 5, "shanivara": 5, "ಶನಿವಾರ": 5, "शनिवार": 5,
    "sunday": 6, "ravivar": 6, "bhanuvara": 6, "ಭಾನುವಾರ": 6, "रविवार": 6,
}


def _detect_language(text: str) -> str:
    has_kannada = bool(re.search(r"[\u0C80-\u0CFF]", text))
    has_hindi = bool(re.search(r"[\u0900-\u097F]", text))
    # Ignore standalone apparel size tokens (S/M/L/XL/XXL/XS) when checking for Latin words
    text_no_sizes = re.sub(r"\b(?:XXL|XL|XS|S|M|L)\b", " ", text)
    has_latin = bool(re.search(r"[A-Za-z]{2,}", text_no_sizes))

    lower = text.lower()
    kn_translit = any(w in lower for w in ("nanage", "beku", "neeli", "kempu", "bili", "naale", "shukravara"))
    hi_translit = any(w in lower for w in ("mujhe", "chahiye", "chahie", "neela", "laal", "kal ", "shukravar"))

    scripts = sum([has_kannada, has_hindi, has_latin])
    if (has_kannada and has_latin) or (has_hindi and has_latin) or scripts > 1:
        return "mixed"
    if has_kannada or kn_translit:
        return "kn"
    if has_hindi or hi_translit:
        return "hi"
    return "en"


def _resolve_weekday(target_weekday: int, today: date) -> str:
    days_ahead = (target_weekday - today.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return (today + timedelta(days=days_ahead)).isoformat()


def _extract_delivery_date(text: str, today: date) -> Optional[str]:
    lower = text.lower()
    iso_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", text)
    if iso_match:
        return iso_match.group(1)

    if any(tok in lower for tok in ("today", "eega", "ivattu", "ಇಂದು", "आज")):
        return today.isoformat()
    if any(tok in lower for tok in ("tomorrow", "naale", "ನಾಳೆ", "कल")):
        return (today + timedelta(days=1)).isoformat()

    for name, idx in _WEEKDAY_MAP.items():
        if name in lower:
            return _resolve_weekday(idx, today)

    return None


def _extract_size(text: str) -> Optional[str]:
    # Free size check
    if re.search(r"\bfree\s*size\b", text, re.IGNORECASE):
        return "Free Size"

    # Explicit size label: "size M", "M size", "ಸೈಜ್ M", "साइज L"
    explicit = re.search(
        r"(?:\bsize\s*[:\-]?\s*(XXL|XL|XS|S|M|L|3[68]|4[0246])\b|\b(XXL|XL|XS|S|M|L)\s+size\b|(?:ಸೈಜ್|साइज)\s*[:\-]?\s*(XXL|XL|XS|S|M|L)\b)",
        text,
        re.IGNORECASE,
    )
    if explicit:
        for grp in explicit.groups():
            if grp:
                return grp.upper()

    # Standalone upper-case size token when paired with apparel context
    standalone = re.search(r"(?<![A-Za-z])(XXL|XL|XS|M|L|S)(?![A-Za-z])", text)
    if standalone:
        token = standalone.group(1)
        # Avoid false positives on lowercase 's' or 'm' unless clearly uppercase
        if token in ("XXL", "XL", "XS", "M", "L", "S") and re.search(rf"\b{token}\b", text):
            return token

    return None


def _extract_quantity(text: str, language: str = "en") -> Optional[int]:
    # Avoid matching dates like 2026-12-10 or phone numbers >= 6 digits
    cleaned = re.sub(r"\b20\d{2}-\d{2}-\d{2}\b", " ", text)
    cleaned = re.sub(r"\+?\d[\d\s\-]{7,}\d", " ", cleaned)
    # Remove size numbers like "size 40"
    cleaned = re.sub(r"\bsize\s*[:\-]?\s*\d+\b", " ", cleaned, flags=re.IGNORECASE)

    num_match = re.search(r"\b(\d{1,4})\b", cleaned)
    if num_match:
        val = int(num_match.group(1))
        if val > 0:
            return val

    lower = cleaned.lower()
    for word, val in sorted(_EN_WORD_NUMBERS.items(), key=lambda x: -len(x[0])):
        if re.search(rf"\b{re.escape(word)}\b", lower):
            return val

    if language in ("hi", "kn", "mixed"):
        # Avoid English auxiliary "do you / do we / do they / do I"
        indic_cleaned = re.sub(r"\bdo\s+(?:you|we|they|i|not)\b", " ", lower)
        for word, val in sorted(_INDIC_WORD_NUMBERS.items(), key=lambda x: -len(x[0])):
            if re.search(rf"\b{re.escape(word)}\b", indic_cleaned):
                return val

    return None


def _build_clarifying_question(missing_fields: list[str], language: str) -> Optional[str]:
    if not missing_fields:
        return None
    if language == "kn":
        return f"ದಯವಿಟ್ಟು ಈ ವಿವರಗಳನ್ನು ತಿಳಿಸಿ: {', '.join(missing_fields)} (ಉದಾ: ಉತ್ಪನ್ನದ ಹೆಸರು ಮತ್ತು ಪ್ರಮಾಣ)."
    if language == "hi":
        return f"कृपया ये विवरण साझा करें: {', '.join(missing_fields)} (जैसे उत्पाद का नाम और मात्रा)।"
    return f"Could you please clarify the missing order details: {', '.join(missing_fields)}?"


def parse_order_intent_mock(message: str, customer_name: Optional[str] = None) -> ExtractedOrderIntent:
    """Deterministic multilingual parser used only when live Gemini is unavailable."""
    today = date.today()
    language = _detect_language(message)
    lower = message.lower()

    colour: Optional[str] = None
    for token, canonical in sorted(_COLOUR_MAP.items(), key=lambda x: -len(x[0])):
        if re.search(r"[\u0900-\u0CFF]", token):
            if token in message:
                colour = canonical
                break
        elif re.search(rf"\b{re.escape(token)}\b", lower):
            colour = canonical
            break

    product_name: Optional[str] = None
    product_category: Optional[str] = None
    for pattern, p_name, p_cat in _PRODUCT_PATTERNS:
        if re.search(pattern, message, re.IGNORECASE):
            product_name = p_name
            product_category = p_cat
            break

    size = _extract_size(message)
    quantity = _extract_quantity(message, language=language)
    requested_delivery_date = _extract_delivery_date(message, today)

    extracted_customer = customer_name
    if not extracted_customer:
        name_match = re.search(r"(?:my name is|i am|this is|from)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)", message)
        if name_match:
            extracted_customer = name_match.group(1).strip()

    missing_fields: list[str] = []
    if not product_name and not product_category:
        missing_fields.append("product")
    if quantity is None or quantity <= 0:
        missing_fields.append("quantity")

    clarifying_question = _build_clarifying_question(missing_fields, language)

    return ExtractedOrderIntent(
        customer_name=extracted_customer,
        product_name=product_name,
        product_category=product_category,
        colour=colour,
        size=size,
        quantity=quantity,
        requested_delivery_date=requested_delivery_date,
        language=language,
        special_instructions=None,
        missing_fields=missing_fields,
        clarifying_question=clarifying_question,
    )


def extract_order_intent_with_gemini(
    message: str, customer_name: Optional[str] = None
) -> tuple[ExtractedOrderIntent, str, Optional[str]]:
    """
    Extract structured order intent using official google-genai SDK.
    Falls back cleanly to MOCK_DEMO when GEMINI_API_KEY is missing or API call fails.
    """
    api_key = get_gemini_api_key()
    model_name = get_gemini_model()

    if not api_key:
        intent = parse_order_intent_mock(message, customer_name=customer_name)
        return (
            intent,
            "MOCK_DEMO",
            "GEMINI_API_KEY is not configured; using deterministic MOCK_DEMO parser (not live Gemini AI).",
        )

    today_str = date.today().isoformat()
    weekday_str = date.today().strftime("%A")
    system_prompt = (
        "You are an AI order-intake extractor for Kaveri Vastra Retail, an Indian clothing store.\n"
        f"Today's date is {today_str} ({weekday_str}).\n"
        "Extract structured order details from customer messages in English, Kannada, Hindi, or mixed languages.\n"
        "Rules:\n"
        "1. NEVER invent or guess missing fields, SKUs, or prices. Leave unknown fields null.\n"
        "2. Translate product category/colour/size into clean English (e.g., Blue, Red, Shirts, Sarees, Kurtas, M, L, XL, Free Size).\n"
        "3. Resolve relative delivery dates like 'by Friday' or 'tomorrow' to YYYY-MM-DD based on today's date.\n"
        "4. Set language to 'en', 'kn', 'hi', or 'mixed'.\n"
        "5. If product or quantity is missing, include them in missing_fields and write a polite clarifying_question.\n"
    )
    user_prompt = (
        f"Customer name hint: {customer_name or 'Not provided'}\n"
        f"Customer message: {message}"
    )

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                response_mime_type="application/json",
                response_schema=ExtractedOrderIntent,
                temperature=0.1,
            ),
        )

        parsed_obj = getattr(response, "parsed", None)
        if isinstance(parsed_obj, ExtractedOrderIntent):
            intent = parsed_obj
        else:
            raw_text = (getattr(response, "text", None) or "").strip()
            data = json.loads(raw_text)
            intent = ExtractedOrderIntent.model_validate(data)

        if customer_name and not intent.customer_name:
            intent.customer_name = customer_name

        # Ensure deterministic missing_fields validation for product and quantity
        missing = list(intent.missing_fields or [])
        if not intent.product_name and not intent.product_category and "product" not in missing:
            missing.append("product")
        if (intent.quantity is None or intent.quantity <= 0) and "quantity" not in missing:
            missing.append("quantity")
        intent.missing_fields = missing
        if missing and not intent.clarifying_question:
            intent.clarifying_question = _build_clarifying_question(missing, intent.language)

        return intent, "LIVE_GEMINI", None

    except Exception as exc:
        intent = parse_order_intent_mock(message, customer_name=customer_name)
        return (
            intent,
            "MOCK_DEMO",
            f"Live Gemini ({model_name}) call failed ({exc.__class__.__name__}: {exc}); using MOCK_DEMO parser.",
        )
