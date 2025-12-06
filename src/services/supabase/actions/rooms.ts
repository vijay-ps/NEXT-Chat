"use server"

import z from "zod"
import { createRoomSchema } from "../schemas/rooms"
import { getCurrentUser } from "../lib/getCurrentUser"
import { createAdminClient } from "../server"
import { redirect } from "next/navigation"

export async function createRoom(unsafeData: z.infer<typeof createRoomSchema>) {
  const { success, data } = createRoomSchema.safeParse(unsafeData)

  if (!success) {
    return { error: true, message: "Invalid room data" }
  }

  const user = await getCurrentUser()
  if (user == null) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = createAdminClient()

  const { data: room, error: roomError } = await supabase
    .from("chat_room")
    .insert({
      name: data.name,
      is_public: data.isPublic,
      access_code: data.isPublic ? null : data.accessCode,
    })
    .select("id")
    .single()

  if (roomError || room == null) {
    return { error: true, message: "Failed to create room" }
  }

  const { error: membershipError } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: room.id, member_id: user.id })

  if (membershipError) {
    console.error(membershipError)
    return { error: true, message: "Failed to add user to room" }
  }

  redirect(`/rooms/${room.id}`)
}

export async function addUserToRoom({
  roomId,
  userId,
}: {
  roomId: string
  userId: string
}) {
  const currentUser = await getCurrentUser()
  if (currentUser == null) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = createAdminClient()

  const { data: roomMembership, error: roomMembershipError } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", currentUser.id)
    .single()

  if (roomMembershipError || !roomMembership) {
    return { error: true, message: "Current user is not a member of the room" }
  }

  const { data: userProfile } = await supabase
    .from("user_profile")
    .select("id")
    .eq("id", userId)
    .single()

  if (userProfile == null) {
    return { error: true, message: "User not found" }
  }

  const { data: existingMembership } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", userProfile.id)
    .single()

  if (existingMembership) {
    return { error: true, message: "User is already a member of the room" }
  }

  const { error: insertError } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: roomId, member_id: userProfile.id })

  if (insertError) {
    return { error: true, message: "Failed to add user to room" }
  }

  return { error: false, message: "User added to room successfully" }
}

export async function joinRoom(roomId: string) {
  const user = await getCurrentUser()
  if (!user) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = createAdminClient()

  // Check if already a member
  const { data: existingMembership } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", user.id)
    .single()

  if (existingMembership) {
    return { error: false, message: "Already a member" }
  }

  // Check if room is public
  const { data: room } = await supabase
    .from("chat_room")
    .select("is_public")
    .eq("id", roomId)
    .single()

  if (!room) {
    return { error: true, message: "Room not found" }
  }

  if (!room.is_public) {
    return { error: true, message: "Room is private" }
  }

  // Add to room
  const { error } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: roomId, member_id: user.id })

  if (error) {
    console.error("Join Room Error:", error)
    return { error: true, message: "Failed to join room" }
  }

  return { error: false, message: "Joined room successfully" }
}

export async function joinRoomWithCode(roomId: string, code: string) {
  const user = await getCurrentUser()
  if (!user) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = createAdminClient()

  // Verify code
  const { data: room } = await supabase
    .from("chat_room")
    .select("access_code")
    .eq("id", roomId)
    .single()

  if (!room) {
    return { error: true, message: "Room not found" }
  }

  if (room.access_code !== code) {
    return { error: true, message: "Invalid access code" }
  }

  // Join
  return joinRoom(roomId)
}
