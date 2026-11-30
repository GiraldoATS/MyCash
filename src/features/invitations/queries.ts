import "server-only";
import { createClient } from "@/lib/supabase/server";

export type InvitationStatus = "available" | "used" | "expired" | "revoked";

export type InvitationRow = {
  id: string;
  code: string;
  note: string | null;
  status: InvitationStatus;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  used_by_name: string | null;
  used_by_email: string | null;
};

export type SeatsSummary = { max_users: number; registered: number; pending: number };

/** Admin-only: the database functions verify the role again. */
export async function listInvitations(): Promise<InvitationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_invitations");
  if (error) throw new Error(error.message);
  return (data ?? []) as InvitationRow[];
}

export async function getSeatsSummary(): Promise<SeatsSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("seats_summary").single();
  if (error) throw new Error(error.message);
  return data as SeatsSummary;
}
