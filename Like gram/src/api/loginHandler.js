import { supabase, isSupabaseConfigured } from "../lib/supabase";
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

export async function updateCurrentUser(body) {
  if (!isSupabaseConfigured) {
    return localStore.updateProfile(body);
  }
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return { status: false, message: "Unauthorized" };

  const { data: profile, error } = await supabase
    .from("profiles")
    .update({
      first_name: body.first_name,
      last_name: body.last_name,
      bio: body.bio,
      dob: body.dob,
      phone: body.phone,
      profile_pic: body.profile_pic,
      cover_pic: body.cover_pic,
      work: body.work,
      location: body.location,
      hometown: body.hometown,
      interests: body.interests,
      profile_completed: true,
    })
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
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}
