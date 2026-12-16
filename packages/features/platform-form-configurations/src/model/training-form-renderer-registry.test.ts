import { describe, expect, it } from "vitest";
import { trainingFormConfigurationCopy } from "../constants/training-form-configuration-copy";
import {
  getTrainingRendererCapabilities,
  isCanonicalTrainingRenderer,
  normalizeTrainingRenderer,
  toTrainingFormApiRenderer,
  trainingRendererConcepts,
} from "./training-form-renderer-registry";

describe("Training renderer registry", () => {
  it("exposes the 14 canonical concepts derived from Training copy", () => {
    const copyIds = Object.keys(trainingFormConfigurationCopy.fieldTypes);
    expect(trainingRendererConcepts).toHaveLength(14);
    expect(trainingRendererConcepts.map((concept) => concept.id)).toEqual(copyIds);
    expect(trainingRendererConcepts.every((concept) => concept.label === trainingFormConfigurationCopy.fieldTypes[concept.id])).toBe(true);
  });

  it("normalizes every legacy alias onto a canonical concept", () => {
    const aliases: Record<string, string> = {
      short_text: "text", text_input: "text", rich_text_editor: "rich_text", long_text: "textarea",
      select: "dropdown", radio_group: "radio", checkbox: "multi_select", checkbox_group: "multi_select",
      multiselect: "multi_select", datetime: "date", time_picker: "time", reference_url: "url",
      image_uploader: "media_upload", additional_images: "media_upload", media: "media_upload",
      document_uploader: "file_upload", supporting_document: "file_upload", video_input: "video",
      tag_input: "tags",
    };
    for (const [alias, concept] of Object.entries(aliases)) {
      expect(normalizeTrainingRenderer(alias)).toBe(concept);
      expect(isCanonicalTrainingRenderer(alias)).toBe(true);
    }
    expect(normalizeTrainingRenderer("  Video Input ")).toBe("video");
    expect(normalizeTrainingRenderer("backend_added_renderer")).toBe("backend_added_renderer");
    expect(isCanonicalTrainingRenderer("backend_added_renderer")).toBe(false);
  });

  it("advertises validation affordances for the correct concepts", () => {
    expect(getTrainingRendererCapabilities("text").pattern).toBe(true);
    expect(getTrainingRendererCapabilities("textarea").pattern).toBe(true);
    expect(getTrainingRendererCapabilities("url").pattern).toBe(true);
    expect(getTrainingRendererCapabilities("rich_text").pattern).toBe(false);
    expect(getTrainingRendererCapabilities("number").step).toBe(true);
    expect(getTrainingRendererCapabilities("date").step).toBe(true);
    expect(getTrainingRendererCapabilities("time").step).toBe(true);
    expect(getTrainingRendererCapabilities("text").step).toBe(false);
    for (const renderer of ["media_upload", "file_upload", "video", "image_uploader", "document_uploader", "video_input"]) {
      expect(getTrainingRendererCapabilities(renderer).upload).toBe(true);
    }
    expect(getTrainingRendererCapabilities("select").options).toBe(true);
  });

  it("maps canonical concepts to the existing API renderer identifiers", () => {
    const expected: Record<string, string> = {
      text: "text", rich_text: "rich_text_editor", textarea: "textarea", dropdown: "select",
      radio: "radio_group", multi_select: "multi_select", number: "number", date: "date",
      time: "time_picker", url: "url", media_upload: "image_uploader", file_upload: "document_uploader",
      video: "video_input", tags: "tag_input",
    };
    for (const concept of trainingRendererConcepts) {
      expect(toTrainingFormApiRenderer(concept.id)).toBe(expected[concept.id]);
    }
    expect(toTrainingFormApiRenderer("custom_backend_renderer")).toBe("custom_backend_renderer");
  });
});
