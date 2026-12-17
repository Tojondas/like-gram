import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";
import { localStore } from "../lib/localStore";

function mapProfileToUser(profile) {
  if (!profile) return null;
  return {
    user_id: profile.id,
    first_name: profile.first_name,
    last_name: profile.last_name,
    email: profile.email,
    phone: profile.phone || "",
    dob: profile.dob || "",
    gender: profile.gender,
    role: profile.role,
    status: profile.status,
    bio: profile.bio || "",
    cover_pic: profile.cover_pic || "",
    work: profile.work || "",
    location: profile.location || "",
    hometown: profile.hometown || "",
    interests: profile.interests || "",
    profile_completed: Boolean(profile.profile_completed),
    profile_pic:
      profile.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${profile.first_name} ${profile.last_name}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    created_at: profile.created_at,
  };
}

export async function fetchLoginData(method, body = null) {
  if (!isSupabaseConfigured) {
    return localStore.login(body?.email, body?.password);
  }

  let identifier = (body?.email || "").trim();
  const password = body?.password || "";

  // If user typed a phone number instead of email, look up their email via secure RPC (or sanitized fallback)
  if (!identifier.includes("@")) {
    const safeIdentifier = identifier.replace(/[^0-9+() -]/g, "").trim();
    const cleanDigits = identifier.replace(/\D/g, "");
    if (!cleanDigits) {
      return {
        status: false,
        message: "Please enter a valid email address or phone number.",
      };
    }

    let resolvedEmail = null;
    try {
      const { data: rpcEmail, error: rpcErr } = await supabase.rpc("get_email_by_phone", {
        p_phone: cleanDigits,
      });
      if (!rpcErr && rpcEmail) {
        resolvedEmail = rpcEmail;
      }
    } catch {
      // Fallback if RPC is not yet deployed
    }

    if (!resolvedEmail) {
      const { data: matchedProfile } = await supabase
        .from("profiles")
        .select("email")
        .or(`phone.eq.${safeIdentifier},phone.eq.${cleanDigits}`)
        .maybeSingle();
      resolvedEmail = matchedProfile?.email || null;
    }

    if (!resolvedEmail) {
      return {
        status: false,
        message: "No account found with this phone number. Please use your email or Sign Up first.",
      };
    }
    identifier = resolvedEmail;
  }

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: identifier.toLowerCase(),
    password,
  });

  if (authError || !authData?.user) {
    return {
      status: false,
      message: authError?.message || "Invalid email or password.",
    };
  }

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (!profile) {
    const meta = authData.user.user_metadata || {};
    const fName = meta.first_name || "User";
    const lName = meta.last_name || "";
    const { data: created } = await supabase
      .from("profiles")
      .upsert({
        id: authData.user.id,
        first_name: fName,
        last_name: lName,
        email: authData.user.email,
        phone: meta.phone || "",
        dob: meta.dob || "",
        gender: meta.gender || "others",
        role: "user",
        status: "active",
        profile_pic: `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${fName} ${lName}`.trim()
        )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      })
      .select("*")
      .maybeSingle();
    profile = created;
  }

  if (!profile) {
    return {
      status: false,
      message: "Profile not found. Please run the INSERT policy in Supabase SQL Editor.",
    };
  }

  if (profile.status === "banned") {
    await supabase.auth.signOut();
    return {
      status: false,
      message: "Your account has been suspended by an administrator.",
    };
  }

  return {
    status: true,
    user: mapProfileToUser(profile),
    token: authData.session?.access_token || "supabase-session",
  };
}

export async function fetchSignUpData(body) {
  if (!isSupabaseConfigured) {
    return localStore.signup(body);
  }

  const email = (body?.email || "").trim().toLowerCase();
  const password = body?.password || "";

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: body.first_name,
        last_name: body.last_name,
        phone: body.phone || "",
        dob: body.dob || "",
        gender: body.gender || "others",
      },
    },
  });

  if (authError) {
    return { status: false, message: authError.message };
  }

  if (!authData?.session) {
    return {
      status: false,
      message:
        "Account created! Please check your email to confirm your address, or disable 'Confirm email' in Supabase Auth settings.",
    };
  }

  // Wait briefly for trigger to insert profile, or auto-create it
  let profile = null;
  for (let i = 0; i < 3; i++) {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (data) {
      profile = data;
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  if (!profile) {
    const { data: created } = await supabase
      .from("profiles")
      .upsert({
        id: authData.user.id,
        first_name: body.first_name || "User",
        last_name: body.last_name || "",
        email,
        phone: body.phone || "",
        dob: body.dob || "",
        gender: body.gender || "others",
        role: "user",
        status: "active",
        profile_pic: `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${body.first_name || "User"} ${body.last_name || ""}`.trim()
        )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      })
      .select("*")
      .maybeSingle();
    profile = created;
  }

  if (!profile) {
    profile = {
      id: authData.user.id,
      first_name: body.first_name || "User",
      last_name: body.last_name || "",
      email,
      phone: body.phone || "",
      dob: body.dob || "",
      gender: body.gender || "others",
      role: "user",
      status: "active",
      bio: "",
      cover_pic: "",
      work: "",
      location: "",
      hometown: "",
      interests: "",
      profile_completed: false,
      profile_pic: `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${body.first_name || "User"} ${body.last_name || ""}`.trim()
      )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      created_at: new Date().toISOString(),
    };
  }

  return {
    status: true,
    user: mapProfileToUser(profile),
    token: authData.session.access_token,
  };
}

export async function fetchCurrentUser() {
  if (!isSupabaseConfigured) {
    const user = JSON.parse(localStorage.getItem("user_token") || "null");
    return user ? { status: true, user } : { status: false, message: "Unauthorized" };
  }
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return { status: false, message: "Unauthorized" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authData.user.id)
    .single();
  return { status: true, user: mapProfileToUser(profile) };
}

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function extractStoragePathFromPublicUrl(url, bucket = "reels") {
  if (!url || typeof url !== "string") return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split("?")[0];
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(blob);
  });
}

async function getAccessTokenSafe() {
  if (!isSupabaseConfigured || !supabase) return "";
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || "";
  } catch {
    return "";
  }
}

function parseDataUrlToBlob(dataUrl) {
  const match = String(dataUrl || "").match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Invalid base64 image data URL");
  }
  const mimeType = match[1].toLowerCase();
  const binary = atob(match[2].replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    mimeType,
    blob: new Blob([bytes], { type: mimeType }),
  };
}

export async function uploadProfileMediaCall(
  dataUrlOrFile,
  kind = "avatar",
  previousUrl = "",
  saveToProfile = false
) {
  if (!isSupabaseConfigured || !supabase) {
    if (typeof dataUrlOrFile === "string") {
      return { status: true, url: dataUrlOrFile };
    }
    return { status: false, message: "Invalid image input" };
  }

  let imageDataUrl = "";
  let blob = null;
  let mimeType = "image/jpeg";

  try {
    if (typeof dataUrlOrFile === "string") {
      if (dataUrlOrFile.startsWith("https://") || dataUrlOrFile.startsWith("http://")) {
        return { status: true, url: dataUrlOrFile };
      }
      imageDataUrl = dataUrlOrFile;
      const parsed = parseDataUrlToBlob(dataUrlOrFile);
      blob = parsed.blob;
      mimeType = parsed.mimeType || "image/jpeg";
    } else if (dataUrlOrFile instanceof Blob) {
      blob = dataUrlOrFile;
      mimeType = dataUrlOrFile.type || "image/jpeg";
      imageDataUrl = await blobToDataUrl(dataUrlOrFile);
    } else {
      return { status: false, message: "Unsupported image format" };
    }
  } catch {
    return { status: false, message: "Failed to process image" };
  }

  const normalizedMime = mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
    return { status: false, message: "Only JPG, PNG, WebP, or GIF images are allowed." };
  }
  if (blob.size > 4 * 1024 * 1024) {
    return { status: false, message: "Image must be smaller than 4MB." };
  }

  // Primary path: upload via authenticated serverless endpoint (bypasses Storage RLS/JWT drift)
  try {
    const token = await getAccessTokenSafe();
    const apiResp = await fetch("/api/auth?action=upload-profile-media", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        imageDataUrl,
        kind,
        previousUrl,
        saveToProfile,
      }),
    });

    if (apiResp.status !== 404 && apiResp.status !== 500) {
      const apiData = await apiResp.json().catch(() => ({}));
      if (apiResp.ok && apiData?.ok && apiData?.url) {
        if (apiData.session) {
          await syncSupabaseClientSession(apiData.session);
        }
        return {
          status: true,
          url: apiData.url,
          previousStoragePath: apiData.previousStoragePath || null,
          user: apiData.user || null,
        };
      }
      return {
        status: false,
        message: apiData?.message || `Image upload failed (${apiResp.status}).`,
      };
    }
  } catch {
    // Only fall back to direct client upload if /api/auth is unreachable
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Session expired. Please sign in again." };

  const ext = normalizedMime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const version = Date.now();
  const path = `profiles/${uid}/${kind}-${version}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("reels")
    .upload(path, blob, {
      contentType: normalizedMime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadErr) {
    return { status: false, message: uploadErr.message || "Image upload failed" };
  }

  const { data: pub } = supabase.storage.from("reels").getPublicUrl(path);
  const versionedUrl = pub?.publicUrl ? `${pub.publicUrl}?v=${version}` : null;
  if (!versionedUrl) {
    return { status: false, message: "Could not obtain public image URL" };
  }

  return {
    status: true,
    url: versionedUrl,
    previousStoragePath: extractStoragePathFromPublicUrl(previousUrl, "reels"),
  };
}

export async function removeOldProfileMediaCall(storagePath) {
  if (!isSupabaseConfigured || !supabase || !storagePath) return;
  try {
    const uid = await getFastUserId();
    if (!uid || !storagePath.startsWith(`profiles/${uid}/`)) return;
    await supabase.storage.from("reels").remove([storagePath]);
  } catch {
    // Non-fatal cleanup error
  }
}

export async function updateCurrentUser(body) {
  if (!isSupabaseConfigured) {
    return localStore.updateProfile(body);
  }

  const updates = { profile_completed: true };
  const allowedFields = [
    "first_name",
    "last_name",
    "bio",
    "dob",
    "phone",
    "profile_pic",
    "cover_pic",
    "work",
    "location",
    "hometown",
    "interests",
  ];
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates[field] = body[field];
    }
  }

  try {
    const token = await getAccessTokenSafe();
    const apiResp = await fetch("/api/auth?action=update-profile", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(updates),
    });

    if (apiResp.status !== 404) {
      const apiData = await apiResp.json().catch(() => ({}));
      if (apiResp.ok && apiData?.ok && apiData?.user) {
        if (apiData.session) {
          await syncSupabaseClientSession(apiData.session);
        }
        return { status: true, user: apiData.user };
      }
      return {
        status: false,
        message: apiData?.message || "Failed to update profile.",
      };
    }
  } catch {
    // Fallback to direct client Supabase query if /api/auth is unavailable
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return { status: false, message: "Unauthorized" };

  const { data: profile, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", authData.user.id)
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  return { status: true, user: mapProfileToUser(profile) };
}

export async function resetUserPassword(identifier, newPassword = "") {
  if (!isSupabaseConfigured) {
    return localStore.resetPassword(identifier, newPassword);
  }
  let email = (identifier || "").trim();
  if (!email.includes("@")) {
    const cleanPhone = email.replace(/[\s-]/g, "");
    const { data: profileByPhone } = await supabase
      .from("profiles")
      .select("email")
      .eq("phone", cleanPhone)
      .maybeSingle();
    if (!profileByPhone?.email) {
      return {
        status: false,
        message: "No account found with that phone number. Please enter your registered email.",
      };
    }
    email = profileByPhone.email;
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) return { status: false, message: error.message };
  return {
    status: true,
    message: `Password reset link sent to ${email}! Check your inbox/spam and click the link to set a new password.`,
  };
}

export async function updateRecoveryPassword(newPassword) {
  if (!isSupabaseConfigured || !supabase) {
    return { status: false, message: "Supabase not configured" };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { status: false, message: error.message };
  await supabase.auth.signOut();
  return { status: true, message: "Password updated successfully! You can now log in." };
}

export async function signOutUser() {
  try {
    await fetch("/api/auth?action=logout", {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Ignore network errors during logout
  }
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}

async function syncSupabaseClientSession(session) {
  if (!isSupabaseConfigured || !supabase || !session?.access_token || !session?.refresh_token) {
    return;
  }
  try {
    await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
  } catch {
    // Ignore setSession error
  }
}

export async function registerEmailCall(email, phone = "") {
  try {
    const resp = await fetch("/api/auth?action=register-email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, phone }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      status: Boolean(resp.ok && data?.ok),
      alreadyRegistered: Boolean(data?.alreadyRegistered),
      needsEmailProvider: Boolean(data?.needsEmailProvider),
      needsServiceRole: Boolean(data?.needsServiceRole),
      delivery: data?.delivery || "email",
      message: data?.message || (resp.ok ? "Verification OTP sent." : "Could not send verification OTP."),
    };
  } catch {
    return { status: false, message: "Could not reach authentication server." };
  }
}

export async function verifyEmailOtpCall({ email, otp }) {
  try {
    const resp = await fetch("/api/auth?action=verify-email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      status: Boolean(resp.ok && data?.ok),
      expired: Boolean(data?.expired),
      email: data?.email || email,
      message: data?.message || "Invalid or expired 6-digit OTP.",
    };
  } catch {
    return { status: false, message: "Could not verify OTP." };
  }
}

export async function verifyEmailTokenCall(token) {
  try {
    const resp = await fetch("/api/auth?action=verify-email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      status: Boolean(resp.ok && data?.ok),
      expired: Boolean(data?.expired),
      email: data?.email || "",
      message: data?.message || "Invalid or expired verification link.",
    };
  } catch {
    return { status: false, message: "Could not verify email link." };
  }
}

export async function sendPhoneOtpCall(phone) {
  try {
    const resp = await fetch("/api/auth?action=send-phone-otp", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      status: Boolean(resp.ok && data?.ok),
      smsConfigured: Boolean(data?.smsConfigured),
      message: data?.message || "Could not send OTP.",
    };
  } catch {
    return { status: false, message: "Could not reach SMS verification service." };
  }
}

export async function completeRegistrationCall(payload) {
  try {
    const resp = await fetch("/api/auth?action=complete-registration", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.ok && data?.user) {
      await syncSupabaseClientSession(data.session);
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("auth_token", data.session?.access_token || "supabase-session");
      localStorage.setItem("user_token", JSON.stringify(data.user));
      return { status: true, user: data.user, token: data.session?.access_token };
    }
    return { status: false, message: data?.message || "Could not complete account creation." };
  } catch {
    return { status: false, message: "Network error while creating account." };
  }
}

export async function loginWithSessionCall({ identifier, password, rememberMe = true }) {
  if (!isSupabaseConfigured) {
    return localStore.login(identifier, password);
  }
  try {
    const resp = await fetch("/api/auth?action=login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    if (resp.status === 404 || resp.status === 502) {
      return fetchLoginData("POST", { email: identifier, password });
    }
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.ok && data?.user) {
      await Promise.race([
        syncSupabaseClientSession(data.session),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);
      return {
        status: true,
        user: data.user,
        token: data.session?.access_token || "supabase-session",
      };
    }
    return { status: false, message: data?.message || "Invalid email/phone or password." };
  } catch {
    return fetchLoginData("POST", { email: identifier, password });
  }
}

export async function restorePersistentSessionCall() {
  if (!isSupabaseConfigured || !supabase) {
    return { status: false };
  }
  try {
    // 1. Check server-side HttpOnly cookie + refresh token rotation first
    const resp = await fetch("/api/auth?action=session", {
      method: "GET",
      credentials: "include",
    });
    if (resp.ok) {
      const data = await resp.json().catch(() => ({}));
      if (data?.ok && data?.user && data?.session?.access_token) {
        await syncSupabaseClientSession(data.session);
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("auth_token", data.session.access_token);
        localStorage.setItem("user_token", JSON.stringify(data.user));
        return { status: true, user: data.user };
      }
    }
    // If server explicitly revoked or rejected cookie (401/403), do not trust stale localStorage
    if (resp.status === 401 || resp.status === 403) {
      // Fallback: check if Supabase itself still holds a valid active session
      const { data: sbData } = await supabase.auth.getUser();
      if (sbData?.user?.id) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", sbData.user.id)
          .maybeSingle();
        if (prof && prof.status === "active") {
          const mapped = mapProfileToUser(prof);
          localStorage.setItem("isLoggedIn", "true");
          localStorage.setItem("user_token", JSON.stringify(mapped));
          return { status: true, user: mapped };
        }
      }
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user_token");
      return { status: false };
    }
  } catch {
    // Offline/dev fallback: verify Supabase Auth user
    const { data: sbData } = await supabase.auth.getUser();
    if (sbData?.user?.id) {
      return { status: true };
    }
  }
  return { status: false };
}

export async function logoutAllDevicesCall() {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const { data: sessData } = await supabase.auth.getSession();
  const token = sessData?.session?.access_token || "";
  try {
    const resp = await fetch("/api/auth?action=logout-all", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const data = await resp.json().catch(() => ({}));
    await supabase.auth.signOut({ scope: "global" }).catch(() => {});
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_token");
    return { status: Boolean(resp.ok && data?.ok), message: data?.message || "Signed out from all devices." };
  } catch {
    return { status: false, message: "Could not sign out from all devices." };
  }
}

export async function changeUserPasswordCall({ currentPassword, newPassword }) {
  if (!isSupabaseConfigured || !supabase) return { status: false, message: "Database not configured." };
  const { data: sessData } = await supabase.auth.getSession();
  const token = sessData?.session?.access_token || "";
  try {
    const resp = await fetch("/api/auth?action=change-password", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await resp.json().catch(() => ({}));
    return { status: Boolean(resp.ok && data?.ok), message: data?.message || "Could not change password." };
  } catch {
    return { status: false, message: "Could not reach server." };
  }
}

export async function requestPasswordResetCall(email) {
  try {
    const resp = await fetch("/api/auth?action=forgot-password", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await resp.json().catch(() => ({}));
    return { status: Boolean(resp.ok && data?.ok), message: data?.message || "Check your inbox." };
  } catch {
    return resetUserPassword(email);
  }
}

export async function confirmPasswordResetCall({ token, newPassword }) {
  try {
    const resp = await fetch("/api/auth?action=reset-password", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await resp.json().catch(() => ({}));
    return { status: Boolean(resp.ok && data?.ok), message: data?.message || "Could not reset password." };
  } catch {
    return { status: false, message: "Could not reach server." };
  }
}

export async function fetchSecurityOverviewCall() {
  if (!isSupabaseConfigured || !supabase) return { sessions: [], logs: [] };
  const uid = await getFastUserId();
  if (!uid) return { sessions: [], logs: [] };
  const [sessRes, logRes] = await Promise.all([
    supabase
      .from("user_sessions")
      .select("id, user_agent, ip_address, remember_me, last_seen_at, expires_at, revoked_at, created_at")
      .eq("user_id", uid)
      .is("revoked_at", null)
      .order("last_seen_at", { ascending: false })
      .limit(10),
    supabase
      .from("security_logs")
      .select("id, event_type, ip_address, user_agent, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  return {
    sessions: sessRes?.data || [],
    logs: logRes?.data || [],
  };
}
