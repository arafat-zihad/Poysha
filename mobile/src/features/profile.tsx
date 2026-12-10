import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { type Account, type ProfileFields, ApiError, errorMessage, request } from "@/lib/api";
import { useSession } from "./session";

const editableFields = ["fullName", "username", "bio", "about", "profilePhoto", "featuredLink"] as const;

export function normalizeLink(value: string | null) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password && url.href.length <= 2048) {
      return url.href;
    }
  } catch {
    // Leave invalid input visible so the creator can fix it.
  }
  return null;
}

function fieldsOf(profile: ProfileFields): ProfileFields {
  const { fullName, username, bio, about, profilePhoto, featuredLink } = profile;
  return { fullName, username, bio, about, profilePhoto, featuredLink };
}

function normalizedFields(draft: ProfileFields): ProfileFields {
  return {
    ...draft,
    fullName: draft.fullName.trim(),
    username: draft.username.trim().toLowerCase(),
    bio: draft.bio?.trim() || null,
    about: draft.about?.trim() || null,
    featuredLink: draft.featuredLink?.trim() ? normalizeLink(draft.featuredLink) ?? draft.featuredLink.trim() : null,
  };
}

function changesBetween(profile: ProfileFields, draft: ProfileFields): Partial<ProfileFields> {
  return Object.fromEntries(editableFields.filter((field) => profile[field] !== draft[field]).map((field) => [field, draft[field]]));
}

export async function pickProfilePhoto() {
  const selection = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false,
  });
  if (selection.canceled) return;
  const { uri, width, height } = selection.assets[0];
  const edge = Math.min(width, height);
  if (edge <= 0) throw new Error("Could not read this photo. Choose another image.");
  const crop = { crop: { originX: Math.floor((width - edge) / 2), originY: Math.floor((height - edge) / 2), width: edge, height: edge } };
  for (const size of [480, 320, 224]) {
    const photo = await manipulateAsync(uri, [crop, { resize: { width: Math.min(size, edge) } }], {
      compress: 0.78, format: SaveFormat.JPEG, base64: true,
    });
    if (photo.base64 && photo.base64.length <= 80_000) return `data:image/jpeg;base64,${photo.base64}`;
  }
  throw new Error("This photo is too large. Try a different image.");
}

type ProfileContextValue = {
  live: Account;
  draft: ProfileFields;
  dirty: boolean;
  busy: boolean;
  conflict: boolean;
  notice: string;
  error: string;
  errors: Partial<Record<keyof ProfileFields, string>>;
  edit: <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => void;
  save: () => Promise<void>;
  reload: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ account, token, children }: { account: Account; token: string; children: ReactNode }) {
  const { endSession } = useSession();
  const [live, setLive] = useState(account);
  const [draft, setDraft] = useState(() => fieldsOf(account));
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<ProfileContextValue["errors"]>({});
  const operation = useRef(false);
  const changes = changesBetween(live, normalizedFields(draft));
  const dirty = Object.keys(changes).length > 0;

  function edit<K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) {
    if (operation.current) return;
    setDraft((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setNotice("");
    if (!conflict) setError("");
  }

  async function save() {
    if (!dirty || operation.current || conflict) return;
    const normalized = normalizedFields(draft);
    const nextErrors: ProfileContextValue["errors"] = {};
    if (!normalized.fullName || normalized.fullName.length > 100) nextErrors.fullName = "Enter a name up to 100 characters.";
    if (!/^[a-z0-9_]{1,30}$/.test(normalized.username)) nextErrors.username = "Use up to 30 letters, numbers, or underscores.";
    if (draft.featuredLink?.trim() && !normalizeLink(draft.featuredLink)) nextErrors.featuredLink = "Enter a full link beginning with https:// or http://.";
    setErrors(nextErrors);
    setNotice("");
    setError("");
    if (Object.keys(nextErrors).length) {
      setError("Check the highlighted fields and try again.");
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const result = await request<Partial<Account>>("/profile", {
        method: "PATCH", body: { ...changes, profileRevision: live.profileRevision }, token,
      });
      const updated = { ...live, ...result };
      setLive(updated);
      setDraft(fieldsOf(updated));
      setNotice("Your profile is live.");
    } catch (cause) {
      endSession(token, cause);
      if (cause instanceof ApiError && cause.status === 412) {
        setConflict(true);
        setError("Your profile changed on another device. Load the latest version to review and keep your edits.");
      } else if (cause instanceof ApiError && cause.field && editableFields.some((field) => field === cause.field)) {
        setErrors({ [cause.field]: cause.message });
        setError("Check the highlighted fields and try again.");
      } else {
        setError(errorMessage(cause, "Could not save your profile."));
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function reload() {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      const latest = await request<Account>("/auth/me", { token });
      if (!latest.username || !latest.profileRevision) throw new Error("Your creator profile is unavailable.");
      const draftEdits = Object.fromEntries(editableFields
        .filter((field) => Object.hasOwn(changes, field))
        .map((field) => [field, draft[field]]));
      setLive(latest);
      setDraft({ ...fieldsOf(latest), ...draftEdits });
      setConflict(false);
      setErrors({});
      setError("");
      setNotice(dirty ? "Latest profile loaded. Review your draft before saving." : "Your profile is up to date.");
    } catch (cause) {
      endSession(token, cause);
      setError(errorMessage(cause, "Could not refresh your profile."));
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  return <ProfileContext.Provider value={{ live, draft, dirty, busy, conflict, notice, error, errors, edit, save, reload }}>
    {children}
  </ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("Profile provider is missing.");
  return context;
}
