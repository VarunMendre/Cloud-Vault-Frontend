const BASE_URL = import.meta.env.VITE_BASE_URL;

export const loginWithGoogle = async (idToken) => {
  const response = await fetch(`${BASE_URL}/auth/google`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ idToken }),
    credentials: "include",
  });
  const responseText = await response.text();
  let data = {};

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { error: responseText };
  }

  if (!response.ok) {
    return {
      ...data,
      error:
        response.status === 429
          ? "Too many Google login attempts. Please try again later."
          : data.error || data.message || "Google login failed.",
    };
  }

  return data;
};
