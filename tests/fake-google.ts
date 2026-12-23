// Stands in for the part of Google the server talks to, so tests need no real
// Google account. The code Google would send back carries the profile itself.

export type GoogleProfile = {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
};

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** Where Google sends someone from its page once they sign in or cancel. */
export function answerFromGoogle(
  googleUrl: string,
  answer: GoogleProfile | "cancel",
): string {
  const asked = new URL(googleUrl).searchParams;
  const back = new URL(asked.get("redirect_uri")!);
  back.searchParams.set("state", asked.get("state")!);
  if (answer === "cancel") back.searchParams.set("error", "access_denied");
  else back.searchParams.set("code", encode(answer));
  return back.href;
}

/** Answers requests for Google's tokens, and passes on all others. */
export function withFakeGoogle(realFetch: typeof fetch): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    if (request.url !== TOKEN_URL) return realFetch(input, init);

    const form = new URLSearchParams(await request.text());
    const profile = JSON.parse(
      Buffer.from(form.get("code")!, "base64url").toString(),
    ) as GoogleProfile;
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: "https://accounts.google.com",
      aud: form.get("client_id"),
      iat: now,
      exp: now + 3600,
      ...profile,
    };
    return Response.json({
      access_token: "fake-access-token",
      expires_in: 3600,
      scope: "openid email profile",
      token_type: "Bearer",
      id_token: `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}.fake`,
    });
  };
}
