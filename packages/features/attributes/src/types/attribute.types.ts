export type AttributeEntityType = "enterprise" | "product" | "service";

export type DynamicAttributeMedia = {
  url: string;
  type: "image" | "video";
  name: string;
  size: number;
  mime: string;
};

export type DynamicAttributeDto = {
  id: string;
  entity_type: string;
  entity_id: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
  is_required?: boolean;
  status?: string;
  created_at?: string;
  media?: DynamicAttributeMedia[];
};

export type CreateDynamicAttributePayload = {
  entity_type: AttributeEntityType;
  entity_id: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
  media?: DynamicAttributeMedia[];
};

export type UpdateDynamicAttributePayload = Partial<{
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
  media: DynamicAttributeMedia[];
}>;
