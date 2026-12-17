import type { ActiveEventFormField, EventCustomValue } from "./events.service";
import { getEventFormFieldType, isEventMediaRenderer, isNumericEventFieldType } from "./event-form-field-type";

/** Converts configured Event form values to the primitive shape accepted by the API. */
export function serializeCustomFieldValue(
  field: ActiveEventFormField,
  value: EventCustomValue["value"],
): EventCustomValue["value"] {
  if (value === null) return null;
  if ([field.value_type, field.renderer].some((valueType) => valueType.trim().toLowerCase() === "boolean" || valueType.trim().toLowerCase() === "checkbox")) {
    return value === true || value === "true";
  }
  if (isNumericEventFieldType(field)) {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : value;
    }
  }
  if (
    Array.isArray(value)
    && field.value_type.trim().toLowerCase() === "string"
    && isEventMediaRenderer(getEventFormFieldType(field))
  ) {
    const serialized = value.map((item) => item.trim()).filter(Boolean).join(", ");
    return serialized || null;
  }
  return value;
}
