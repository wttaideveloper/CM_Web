import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  activateOnboardingForm,
  createOnboardingForm,
  deactivateOnboardingForm,
  deleteOnboardingForm,
  duplicateOnboardingForm,
  getCoreFields,
  getFieldTypes,
  getFormAssignments,
  getFormAudit,
  getFormVersionById,
  getFormVersions,
  getOnboardingFormById,
  getOnboardingForms,
  OnboardingFormApiError,
  publishOnboardingForm,
  restoreOnboardingForm,
  retireOnboardingForm,
  updateFormAssignments,
  updateOnboardingForm,
} from "./onboarding-form.service";

const apiBaseUrl = "/api/platform-super-admin/onboarding-forms";
const formId = "60a4dc49-36b9-4c50-9bb2-36fce5d98c4f";

function successfulResponse(body: unknown = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("onboarding-form service", () => {
  const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    fetchMock.mockImplementation(() => Promise.resolve(successfulResponse()));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses the configurable BFF base for discovery, CRUD, and governance requests", async () => {
    const options = { apiBaseUrl };
    await getFieldTypes(options);
    await getCoreFields(options);
    await getOnboardingForms({ registration_type: "individual", scope: "selective", status: "active" }, options);
    await createOnboardingForm({ name: "Individual", registration_type: "individual", scope: "global", sections: [] }, options);
    await getOnboardingFormById(formId, options);
    await updateOnboardingForm(formId, { name: "Updated", registration_type: "individual", sections: [] }, options);
    await deleteOnboardingForm(formId, options);
    await publishOnboardingForm(formId, options);
    await deactivateOnboardingForm(formId, options);
    await activateOnboardingForm(formId, options);
    await retireOnboardingForm(formId, options);
    await restoreOnboardingForm(formId, options);
    await duplicateOnboardingForm(formId, "Copy", options);
    await getFormAssignments(formId, options);
    await updateFormAssignments(formId, {
      scope: "selective",
      assignment: {
        profession_codes: ["physician"],
        country_codes: ["IN"],
        specialty_codes: [],
        domain_codes: [],
        pillar_codes: [],
      },
    }, options);
    await getFormVersions(formId, options);
    await getFormVersionById(formId, "version-uuid", options);
    await getFormAudit(formId, options);

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    const methods = fetchMock.mock.calls.map(([, init]) => init?.method);
    expect(urls[0]).toBe(`${apiBaseUrl}/field-types`);
    expect(urls[1]).toBe(`${apiBaseUrl}/core-fields`);
    expect(urls[2]).toContain(`${apiBaseUrl}/?registration_type=individual&scope=selective&status=active`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/assignments`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/versions/version-uuid`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/audit`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/publish`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/deactivate`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/activate`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/retire`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/restore`);
    expect(urls).toContain(`${apiBaseUrl}/${formId}/duplicate`);
    expect(methods.slice(7, 13)).toEqual(["PUT", "PUT", "PUT", "PUT", "PUT", "POST"]);
    expect(fetchMock.mock.calls.every(([, init]) => init?.cache === "no-store")).toBe(true);
  });

  it("preserves field aliases and frontend settings in create payloads", async () => {
    const fieldTypes = [
      "text", "rich_text", "textarea", "dropdown", "select", "radio", "checkbox",
      "multiselect", "number", "date", "time", "url", "image", "media_upload",
      "file", "file_upload", "video", "tags",
    ] as const;
    const sections = fieldTypes.map((fieldType, index) => ({
      title: `Section ${index}`,
      fields: [{
        label: `Field ${index}`,
        field_key: `field_${index}`,
        field_type: fieldType,
        renderer: fieldType,
        required: false,
        options: [{ value: "a", label: "A", position: 1 }],
        validation: { min: 1, max: 10 },
        composite_config: {
          frontend_settings: {
            step: 2,
            tooltip: "Explain this field",
            visibility: { field_key: "show_field", operator: "equals", value: "yes" },
            content_visibility: "admin_only",
            upload: { allowed_mime_types: ["image/png"], max_file_size_mb: 4 },
          },
        },
      }],
    }));
    await createOnboardingForm({ name: "All renderers", registration_type: "individual", sections }, { apiBaseUrl });

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      sections: Array<{ fields: Array<{ field_type?: string; renderer: string; composite_config: { frontend_settings: { step: number; upload: { max_file_size_mb: number } } } }> }>;
    };
    expect(requestBody.sections.flatMap((section) => section.fields.map((field) => field.renderer))).toEqual([...fieldTypes]);
    expect(requestBody.sections[0]?.fields[0]?.composite_config.frontend_settings).toMatchObject({
      step: 2,
      upload: { max_file_size_mb: 4 },
    });
  });

  it("retains structured 409 assignment-conflict details", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      code: "ASSIGNMENT_CONFLICT",
      conflicting_configuration_id: formId,
      conflicting_form: { id: formId, name: "Existing form" },
    }), { status: 409, statusText: "Conflict" }));

    await expect(updateFormAssignments(formId, {
      scope: "selective",
      assignment: { profession_codes: [], country_codes: [], specialty_codes: [], domain_codes: [], pillar_codes: [] },
    }, { apiBaseUrl })).rejects.toMatchObject({
      name: "OnboardingFormApiError",
      status: 409,
      code: "ASSIGNMENT_CONFLICT",
      body: { conflicting_configuration_id: formId, conflicting_form: { name: "Existing form" } },
    } satisfies Partial<OnboardingFormApiError>);
  });
});
