import { joinRoom } from "@/services/supabase/actions/rooms";
import { createClient } from "@/services/supabase/server";
import { redirect } from "next/navigation";
import { JoinCodeForm } from "./join-code-form";
import { getCurrentUser } from "@/services/supabase/lib/getCurrentUser";

interface PageProps {
  params: Promise<{
    roomId: string;
  }>;
}

export default async function InvitePage({ params }: PageProps) {
  const { roomId } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/auth/login?next=/invite/${roomId}`);
  }

  const supabase = await createClient();
  const { data: room } = await supabase
    .from("chat_room")
    .select("is_public")
    .eq("id", roomId)
    .single();

  if (!room) {
    return <div>Room not found</div>;
  }

  // Check if already a member
  // We can't easily check 'chat_room_member' with public client due to RLS if we are not member?
  // Actually "Members are viewable by everyone" policy exists.
  const { data: membership } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", user.id)
    .single();

  if (membership) {
    redirect(`/rooms/${roomId}`);
  }

  if (!room.is_public) {
    return <JoinCodeForm roomId={roomId} />;
  }

  // Try to join public room
  const result = await joinRoom(roomId);

  if (result.error) {
    return <div>Error joining room: {result.message}</div>;
  }

  redirect(`/rooms/${roomId}`);
}
