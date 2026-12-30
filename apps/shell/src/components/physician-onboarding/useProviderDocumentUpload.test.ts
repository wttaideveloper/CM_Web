import { describe, expect, it } from "vitest";
import { validateCustomUploadSelection } from "./useProviderDocumentUpload";
import type { FormConfigurationField } from "@ihp/physician-onboarding/types";

describe("validateCustomUploadSelection MIME checks", () => {
  it.each(["image", "file", "video"] as const)(
    "rejects an empty MIME type for %s uploads",
    (renderer) => {
      const field: FormConfigurationField = {
        id: `${renderer}-field`,
        stable_key: `${renderer}_upload`,
        source: "custom",
        renderer,
      };
      const file = new File(["content"], `upload.${renderer}`, { type: "" });

      expect(validateCustomUploadSelection(field, [file], [])).toBe("mime");
    },
  );
});
