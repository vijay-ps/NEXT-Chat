import z from "zod"

export const createRoomSchema = z.object({
  name: z.string().min(1).trim(),
  isPublic: z.boolean(),
  accessCode: z.string().optional(),
}).refine(data => data.isPublic || (data.accessCode && data.accessCode.length > 0), {
  message: "Access code is required for private rooms",
  path: ["accessCode"],
})
