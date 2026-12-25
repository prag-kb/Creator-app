"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PmButton, PmFieldError, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { ErrorText } from "@/components/shared/ErrorText";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ROUTES } from "@/lib/routes";
import { primaryButtonClass } from "@/styles/classes";
import { checkUsername, saveProfile, type UsernameCheck } from "@/api/onboardingApi";
import {
  NAME_MAX_LENGTH,
  PROFILE_MESSAGES,
  USERNAME_ALLOWED,
  USERNAME_MAX_LENGTH,
  profileFormSchema,
} from "@/schemas/onboarding";
import { AvatarPicker } from "./AvatarPicker";

const labelClass = "text-xs leading-4 font-medium text-text-primary";
const inputClass = "mt-2 h-[52px] w-full px-3 text-base sm:text-sm";

const namesSchema = profileFormSchema.pick({ firstName: true, lastName: true });
const usernameSchema = profileFormSchema.shape.username;

export function ProfileForm() {
  const router = useRouter();
  const [avatar, setAvatar] = useState<File | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [isCropping, setIsCropping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheck | null>(null);
  const [isLeaving, startLeaving] = useTransition();

  const namesValid = namesSchema.safeParse({ firstName, lastName }).success;
  const usernameValid = usernameSchema.safeParse(username).success;

  const debouncedUsername = useDebouncedValue(username, 500);
  const namesRef = useRef({ firstName, lastName });
  useEffect(() => {
    namesRef.current = { firstName, lastName };
  }, [firstName, lastName]);
  // Check the username when typing stops. A newer check cancels the one before it.
  useEffect(() => {
    if (!usernameSchema.safeParse(debouncedUsername).success) return;
    const controller = new AbortController();
    checkUsername(debouncedUsername, namesRef.current, controller.signal)
      .then(setUsernameCheck)
      .catch(() => setUsernameCheck(null));
    return () => controller.abort();
  }, [debouncedUsername]);

  const answer = usernameCheck?.username === username ? usernameCheck : null;
  const isUsernameTaken = usernameValid && answer?.available === false;
  const isUsernameFree = usernameValid && answer?.available === true && debouncedUsername === username;

  const parsed = profileFormSchema.safeParse({ avatar, firstName, lastName, username });
  const canContinue = parsed.success && isUsernameFree;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || isLeaving || !canContinue || !parsed.success) return;

    setIsSaving(true);
    try {
      await saveProfile(parsed.data);
      startLeaving(() => router.push(ROUTES.onboardingWebsite));
    } catch {
      // Not saved. The form stays filled in, so the creator can try again.
    }
    setIsSaving(false);
  }

  return (
    <main
      className={`surface-card w-full max-w-[440px] px-6 pt-10 pb-8 sm:px-10 sm:pt-12 sm:pb-12 ${isCropping ? "invisible" : ""}`}
    >
      <header className="text-center">
        <h1 className="text-2xl leading-10 font-semibold text-text-primary">Complete your profile</h1>
        <p className="mt-4 text-[13px] leading-5 text-text-secondary">This is how fans will see you.</p>
      </header>

      <form noValidate onSubmit={handleSubmit}>
        <div className="mt-6 flex justify-center">
          <AvatarPicker
            onChange={setAvatar}
            onCroppingChange={setIsCropping}
            showRequired={namesValid && usernameValid}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <PmTextField
            name="firstName"
            value={firstName}
            onChange={setFirstName}
            className="flex min-w-0 flex-col gap-0"
          >
            <PmLabel className={labelClass}>First Name</PmLabel>
            <PmInput
              autoFocus
              autoComplete="given-name"
              maxLength={NAME_MAX_LENGTH}
              placeholder="First name"
              className={inputClass}
            />
          </PmTextField>
          <PmTextField
            name="lastName"
            value={lastName}
            onChange={setLastName}
            className="flex min-w-0 flex-col gap-0"
          >
            <PmLabel className={labelClass}>Last Name</PmLabel>
            <PmInput
              autoComplete="family-name"
              maxLength={NAME_MAX_LENGTH}
              placeholder="Last name"
              className={inputClass}
            />
          </PmTextField>
        </div>

        <PmTextField
          name="username"
          value={username}
          onChange={(value) => setUsername(value.toLowerCase().replace(USERNAME_ALLOWED, ""))}
          isInvalid={isUsernameTaken}
          validationBehavior="aria"
          className="mt-6 flex flex-col gap-0"
        >
          <PmLabel className={labelClass}>Username</PmLabel>
          <PmInput
            autoComplete="username"
            maxLength={USERNAME_MAX_LENGTH}
            placeholder="Choose a username"
            className={inputClass}
          />
          <PmFieldError className="mt-2">
            {isUsernameTaken && <ErrorText>{PROFILE_MESSAGES.usernameTaken}</ErrorText>}
          </PmFieldError>
        </PmTextField>

        {isUsernameTaken && answer && answer.suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-text-secondary">Try:</span>
            {answer.suggestions.map((suggestion) => (
              <PmButton
                key={suggestion}
                onPress={() => setUsername(suggestion)}
                className="h-6 rounded-full px-2.5 text-[11px] font-medium [--button-bg-hover:var(--color-border-default)] [--button-bg:var(--color-surface-chip)] [--button-fg:var(--color-text-primary)] md:h-6"
              >
                {suggestion}
              </PmButton>
            ))}
          </div>
        )}

        <p aria-live="polite" className="mt-8 text-center text-xs leading-4 text-text-secondary">
          creators.app/{username || "username"}
        </p>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!canContinue}
          isPending={isSaving || isLeaving}
          className={`mt-5 ${primaryButtonClass}`}
        >
          Continue
        </PmButton>
      </form>
    </main>
  );
}
