import { redirect } from "next/navigation";

/** The former nine-field builder is retired; all new Training forms use the full builder. */
export default function NewPlatformTrainingFormBuilderPage() {
  redirect("/training-form-configurations/new");
}
