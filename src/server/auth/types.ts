export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  district: string | null;
  state: string;
}

export interface SessionPayload {
  sessionId: string;
  userId: string;
  expiresAt: Date;
}
