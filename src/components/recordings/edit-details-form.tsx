"use client";

import { useActionState, useState } from "react";
import { updateDetailsAction, type DetailsFormState } from "@/lib/recordings/manage-actions";
import { DESCRIPTION_MAX, LETTER_MAX, TITLE_MAX } from "@/lib/recordings/schema";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";

const initialState: DetailsFormState = { status: "idle" };

export function EditDetailsForm({
  recordingId,
  title,
  description,
  personalLetter,
}: {
  recordingId: string;
  title: string;
  description: string | null;
  personalLetter: string | null;
}) {
  // bind() fixes the recording id on the server action; the form supplies the rest.
  const [state, formAction, pending] = useActionState(updateDetailsAction.bind(null, recordingId), initialState);
  const [descriptionLength, setDescriptionLength] = useState(description?.length ?? 0);
  const [letterLength, setLetterLength] = useState(personalLetter?.length ?? 0);

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message && <Alert tone="error">{state.message}</Alert>}
      {state.status === "success" && state.message && <Alert tone="success">{state.message}</Alert>}

      <TextField
        label="Song title"
        name="title"
        defaultValue={title}
        maxLength={TITLE_MAX}
        required
        errors={state.fieldErrors?.title ? [state.fieldErrors.title] : undefined}
      />
      <TextArea
        label="Description (optional)"
        name="description"
        defaultValue={description ?? ""}
        onChange={(e) => setDescriptionLength(e.target.value.length)}
        count={{ value: descriptionLength, max: DESCRIPTION_MAX }}
        errors={state.fieldErrors?.description ? [state.fieldErrors.description] : undefined}
      />
      <TextArea
        label="Personal letter (optional)"
        name="personalLetter"
        defaultValue={personalLetter ?? ""}
        rows={6}
        onChange={(e) => setLetterLength(e.target.value.length)}
        count={{ value: letterLength, max: LETTER_MAX }}
        hint="Shown to the listener below the player."
        errors={state.fieldErrors?.personalLetter ? [state.fieldErrors.personalLetter] : undefined}
      />
      <Button type="submit" pending={pending} pendingLabel="Saving…" className="self-end">
        Save changes
      </Button>
    </form>
  );
}
