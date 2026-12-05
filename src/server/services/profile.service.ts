import { prisma } from "@/server/db/prisma";
import {
  mapZodIssuesToFieldErrors,
  ServiceError,
} from "@/server/services/errors";
import { updateProfileSchema } from "@/server/validation/profile";

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  district: string | null;
  state: string;
  preferredLanguage: string;
  createdAt: string;
}

export async function getUserProfile(
  userId: string,
): Promise<UserProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      district: true,
      state: true,
      preferredLanguage: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new ServiceError("USER_NOT_FOUND", "Account not found.", 404);
  }

  return {
    ...user,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateUserProfile(
  userId: string,
  payload: unknown,
): Promise<UserProfileDto> {
  const parsed = updateProfileSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted profile fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone,
      district: parsed.data.district,
      state: parsed.data.state,
      preferredLanguage: parsed.data.preferredLanguage,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      district: true,
      state: true,
      preferredLanguage: true,
      createdAt: true,
    },
  });

  return {
    ...updated,
    createdAt: updated.createdAt.toISOString(),
  };
}
