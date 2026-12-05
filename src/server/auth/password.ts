import bcrypt from "bcryptjs";

const BCRYPT_SALT_ROUNDS = 12;

// Precomputed dummy bcrypt hash used to keep login verification timing
// consistent even when an email does not correspond to a registered user.
const DUMMY_PASSWORD_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEeO6V6b6p2Z5y1h5xG6zV8uL6k3Q7M1aS2";

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function verifyDummyPassword(
  plainPassword: string,
): Promise<void> {
  await bcrypt.compare(plainPassword, DUMMY_PASSWORD_HASH);
}
