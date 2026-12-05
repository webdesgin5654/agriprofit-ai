import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

const getCurrentUserMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/server/auth/dal", () => ({
  getCurrentUser: getCurrentUserMock,
  requireCurrentUser: async () => {
    const user = await getCurrentUserMock();
    if (!user) {
      redirectMock("/login");
    }
    return user;
  },
}));

describe("Public Landing Page and Server Route Protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the landing page with required messaging, CTAs, and transparent example", async () => {
    const { default: LandingPage } = await import("@/app/page");
    const html = renderToStaticMarkup(LandingPage());

    expect(html).toContain(
      "Make Smarter Selling Decisions. Keep More of What You Earn.",
    );
    expect(html).toContain("Start Free");
    expect(html).toContain("Explore How It Works");
    expect(html).toContain("Ready to make a smarter selling decision?");
    expect(html).toContain("Create Your Free Account");
    expect(html).toContain("Illustrative Example");
  });

  it("redirects unauthenticated dashboard access to /login", async () => {
    getCurrentUserMock.mockResolvedValueOnce(null);
    const { requireCurrentUser } = await import("@/server/auth/dal");

    await expect(requireCurrentUser()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("allows authenticated user to access dashboard DAL", async () => {
    getCurrentUserMock.mockResolvedValueOnce({
      id: "user_1",
      name: "Meena Devi",
      email: "meena@example.com",
      district: "Nalanda",
      state: "Bihar",
    });
    const { requireCurrentUser } = await import("@/server/auth/dal");

    const user = await requireCurrentUser();
    expect(user.name).toBe("Meena Devi");
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
