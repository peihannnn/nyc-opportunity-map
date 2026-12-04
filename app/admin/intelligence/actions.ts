"use server";

import { revalidatePath } from "next/cache";
import postgres from "postgres";

import { isCurator } from "@/lib/auth/authorize";
import {
  closeListing,
  publishCandidate,
  rejectCandidate,
  type CloseResult,
  type PublicationResult,
} from "@/lib/intelligence/publication";
import { BOROUGHS } from "@/lib/seed/types";
import { getCurrentUser } from "@/lib/supabase/server";

export async function approveCandidateAction(
  candidateId: string,
  formData?: FormData,
): Promise<PublicationResult | { ok: false; reason: "unauthorized" }> {
  const user = await getCurrentUser();
  if (!isCurator(user) || !user?.id)
    return { ok: false, reason: "unauthorized" };
  // Only a known borough value is passed on; anything else is ignored.
  const chosen = String(formData?.get("borough") ?? "");
  const boroughOverride = (BOROUGHS as readonly string[]).includes(chosen)
    ? chosen
    : undefined;
  const sql = connection();
  try {
    const result = await publishCandidate(sql, candidateId, user.id, {
      boroughOverride,
    });
    if (result.ok) {
      revalidatePath("/");
      revalidatePath("/directory");
      revalidatePath("/admin/intelligence");
    }
    return result;
  } finally {
    await sql.end();
  }
}

export async function closeListingAction(
  candidateId: string,
): Promise<CloseResult | { ok: false; reason: "unauthorized" }> {
  const user = await getCurrentUser();
  if (!isCurator(user) || !user?.id)
    return { ok: false, reason: "unauthorized" };
  const sql = connection();
  try {
    const result = await closeListing(sql, candidateId, user.id);
    if (result.ok) {
      revalidatePath("/");
      revalidatePath("/directory");
      revalidatePath("/admin/intelligence");
      revalidatePath(`/admin/intelligence/${candidateId}`);
    }
    return result;
  } finally {
    await sql.end();
  }
}

export async function rejectCandidateAction(
  candidateId: string,
  formData: FormData,
): Promise<void> {
  const user = await getCurrentUser();
  if (!isCurator(user) || !user?.id) throw new Error("Unauthorized");
  const note = String(formData.get("note") ?? "").trim();
  if (!note) throw new Error("A rejection reason is required.");
  const sql = connection();
  try {
    await rejectCandidate(sql, candidateId, user.id, note);
    revalidatePath("/admin/intelligence");
    revalidatePath(`/admin/intelligence/${candidateId}`);
  } finally {
    await sql.end();
  }
}

function connection() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required.");
  // prepare: false: works behind a transaction-mode pooler (see lib/db).
  return postgres(url, { max: 1, prepare: false });
}
