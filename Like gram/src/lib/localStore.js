import {
  BOT_PROFILES,
  generateBotChatReply,
  generateBotComment,
  isBotUser,
} from "./aiBots";

const STORAGE_KEY = "likegram_local_db_v3";

function makeAvatar(name) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=dbeafe&color=1d4ed8&bold=true&size=128`;
}

function getInitialData() {
  return {
    nextUserId: 4,
    nextPostId: 4,
    nextCommentId: 3,
    nextRequestId: 2,
    nextMessageId: 3,
    blockedPairs: [],
    users: [
      {
        user_id: 1,
        first_name: "Admin",
        last_name: "LikeGram",
        email: "admin@likegram.app",
        phone: "9999999999",
        dob: "1998-01-15",
        password: "admin123",
        gender: "others",
        role: "admin",
        status: "active",
        bio: "Platform administrator for Like Gram.",
        profile_pic: makeAvatar("Admin LikeGram"),
        profile_completed: true,
        created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
      {
        user_id: 2,
        first_name: "Alex",
        last_name: "Rivera",
        email: "demo@likegram.app",
        phone: "9876543210",
        dob: "2000-05-12",
        password: "demo123",
        gender: "male",
        role: "user",
        status: "active",
        bio: "Sharing photos, updates, and connecting with friends.",
        profile_pic: makeAvatar("Alex Rivera"),
        profile_completed: true,
        created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      ...BOT_PROFILES.map((b) => ({
        ...b,
        password: "bot-internal-locked",
        created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      })),
    ],
    posts: [
      {
        post_id: 1,
        user_id: 101,
        description:
          "Morning light hit differently today. How is everyone's week going so far?",
        image_url: null,
        created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
        likes: [2, 102],
        bookmarks: [],
      },
      {
        post_id: 2,
        user_id: 102,
        description:
          "Just finished watching an insane cricket match! Drop your thoughts below.",
        image_url: null,
        created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
        likes: [101, 103],
        bookmarks: [],
      },
      {
        post_id: 3,
        user_id: 2,
        description:
          "Joined Like Gram today. Excited to share photos and chat with everyone!",
        image_url: null,
        created_at: new Date(Date.now() - 86400000).toISOString(),
        likes: [101],
        bookmarks: [],
      },
    ],
    comments: [
      {
        comment_id: 1,
        post_id: 1,
        user_id: 102,
        content: "Going great! Just wrapping up some work.",
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        comment_id: 2,
        post_id: 3,
        user_id: 101,
        content: "Welcome Alex! Glad to have you here.",
        created_at: new Date(Date.now() - 1800000).toISOString(),
      },
    ],
    friendRequests: [
      {
        id: 1,
        sender_id: 101,
        receiver_id: 2,
        status: "pending",
        created_at: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    messages: [
      {
        id: 1,
        sender_id: 101,
        receiver_id: 2,
        content: "Hey Alex! Welcome to Like Gram. Feel free to say hi anytime!",
        created_at: new Date(Date.now() - 5400000).toISOString(),
      },
    ],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = getInitialData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    const db = JSON.parse(raw);
    const removedIds = new Set(
      (db.users || [])
        .filter((u) => {
          const full = `${u.first_name || ""} ${u.last_name || ""} ${u.email || ""}`.toLowerCase();
          return full.includes("sonal") || full.includes("doli");
        })
        .map((u) => u.user_id)
    );
    if (removedIds.size > 0) {
      db.users = (db.users || []).filter((u) => !removedIds.has(u.user_id));
      db.posts = (db.posts || []).filter((p) => !removedIds.has(p.user_id));
      db.comments = (db.comments || []).filter((c) => !removedIds.has(c.user_id));
      db.friendRequests = (db.friendRequests || []).filter(
        (r) => !removedIds.has(r.sender_id) && !removedIds.has(r.receiver_id)
      );
      db.messages = (db.messages || []).filter(
        (m) => !removedIds.has(m.sender_id) && !removedIds.has(m.receiver_id)
      );
      db.blockedPairs = (db.blockedPairs || []).filter(
        (b) => !removedIds.has(b.blocker_id) && !removedIds.has(b.blocked_id)
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }
    return db;
  } catch {
    const init = getInitialData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
    return init;
  }
}

function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function sanitize(u) {
  const { password, ...rest } = u;
  return rest;
}

function getCurrentUserFromStorage() {
  try {
    return JSON.parse(localStorage.getItem("user_token"));
  } catch {
    return null;
  }
}

export const localStore = {
  // Supports Email OR Phone Number + Password
  login(identifier, password) {
    const db = loadDb();
    const clean = (identifier || "").trim().toLowerCase();
    const cleanDigits = (identifier || "").replace(/\D/g, "");

    const user = db.users.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        (cleanDigits.length >= 6 && (u.phone || "").replace(/\D/g, "") === cleanDigits)
    );
    if (!user || user.password !== password) {
      return { status: false, message: "Invalid phone/email or password." };
    }
    if (user.status === "banned") {
      return { status: false, message: "Your account has been suspended." };
    }
    return { status: true, user: sanitize(user), token: `local-${user.user_id}` };
  },

  resetPassword(identifier, newPassword) {
    const db = loadDb();
    const clean = (identifier || "").trim().toLowerCase();
    const cleanDigits = (identifier || "").replace(/\D/g, "");
    const idx = db.users.findIndex(
      (u) =>
        u.email.toLowerCase() === clean ||
        (cleanDigits.length >= 6 && (u.phone || "").replace(/\D/g, "") === cleanDigits)
    );
    if (idx === -1) {
      return { status: false, message: "No account found with this phone number or email." };
    }
    if (!newPassword || newPassword.length < 6) {
      return { status: false, message: "New password must be at least 6 characters." };
    }
    db.users[idx].password = newPassword;
    saveDb(db);
    return { status: true, message: "Password updated! You can now log in." };
  },

  signup({ first_name, last_name, email, phone, dob, gender, password }) {
    const db = loadDb();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPhone = (phone || "").replace(/\D/g, "");
    if (cleanEmail && db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { status: false, message: "An account with this email already exists." };
    }
    if (cleanPhone && db.users.some((u) => (u.phone || "").replace(/\D/g, "") === cleanPhone)) {
      return { status: false, message: "An account with this phone number already exists." };
    }
    const newUser = {
      user_id: db.nextUserId++,
      first_name,
      last_name,
      email: cleanEmail || `user_${cleanPhone}@likegram.app`,
      phone: cleanPhone,
      dob: dob || "",
      password,
      gender: gender || "others",
      role: "user",
      status: "active",
      bio: "",
      profile_pic: makeAvatar(`${first_name} ${last_name}`),
      profile_completed: false,
      created_at: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb(db);
    return { status: true, user: sanitize(newUser), token: `local-${newUser.user_id}` };
  },

  updateProfile(body) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const idx = db.users.findIndex((u) => u.user_id === current.user_id);
    if (idx === -1) return { status: false, message: "User not found" };
    db.users[idx] = {
      ...db.users[idx],
      first_name: body.first_name ?? db.users[idx].first_name,
      last_name: body.last_name ?? db.users[idx].last_name,
      bio: body.bio ?? db.users[idx].bio,
      dob: body.dob ?? db.users[idx].dob,
      phone: body.phone ?? db.users[idx].phone,
      profile_pic: body.profile_pic || db.users[idx].profile_pic,
      cover_pic: body.cover_pic ?? db.users[idx].cover_pic ?? "",
      work: body.work ?? db.users[idx].work ?? "",
      location: body.location ?? db.users[idx].location ?? "",
      hometown: body.hometown ?? db.users[idx].hometown ?? "",
      interests: body.interests ?? db.users[idx].interests ?? "",
      profile_completed: true,
    };
    saveDb(db);
    return { status: true, user: sanitize(db.users[idx]) };
  },

  getPosts() {
    const db = loadDb();
    const current = getCurrentUserFromStorage();
    const uid = current?.user_id;
    const blockedSet = new Set(
      (db.blockedPairs || [])
        .filter((b) => b.blocker_id === uid || b.blocked_id === uid)
        .map((b) => (b.blocker_id === uid ? b.blocked_id : b.blocker_id))
    );

    const posts = [...db.posts]
      .sort((a, b) => b.post_id - a.post_id)
      .map((p) => {
        if (blockedSet.has(p.user_id)) return null;
        const author = db.users.find((u) => u.user_id === p.user_id) || {};
        if (author.status === "banned") return null;
        const postComments = db.comments
          .filter((c) => c.post_id === p.post_id)
          .map((c) => {
            const cu = db.users.find((u) => u.user_id === c.user_id) || {};
            return {
              comment_id: c.comment_id,
              parent_id: c.parent_id || null,
              content: c.content,
              created_at: c.created_at,
              user_id: c.user_id,
              first_name: cu.first_name || "User",
              last_name: cu.last_name || "",
              role: cu.role || "user",
              profile_pic: cu.profile_pic || makeAvatar("User"),
            };
          });

        return {
          post_id: p.post_id,
          user_id: p.user_id,
          first_name: author.first_name || "User",
          last_name: author.last_name || "",
          author_role: author.role || "user",
          profile_pic: author.profile_pic || makeAvatar("User"),
          description: p.description,
          pictureUrl: p.image_url,
          created_at: p.created_at,
          likes: p.likes.length,
          comments: postComments.length,
          comments_list: postComments,
          share: 0,
          saved: p.bookmarks.length,
          liked_by_me: uid ? p.likes.includes(uid) : false,
          saved_by_me: uid ? p.bookmarks.includes(uid) : false,
        };
      })
      .filter(Boolean);

    return { status: true, posts };
  },

  createPost({ description, image_url }) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Please log in first." };
    const db = loadDb();
    const newPost = {
      post_id: db.nextPostId++,
      user_id: current.user_id,
      description: description || "",
      image_url: image_url || null,
      created_at: new Date().toISOString(),
      likes: [],
      bookmarks: [],
    };

    // Community bot likes and leaves a natural comment
    const randomBot = BOT_PROFILES[Math.floor(Math.random() * BOT_PROFILES.length)];
    if (randomBot && current.user_id !== randomBot.user_id) {
      newPost.likes.push(randomBot.user_id);
      const botComment = {
        comment_id: db.nextCommentId++,
        post_id: newPost.post_id,
        user_id: randomBot.user_id,
        content: generateBotComment(description, Boolean(image_url)),
        created_at: new Date(Date.now() + 1000).toISOString(),
      };
      db.comments.push(botComment);
    }

    db.posts.push(newPost);
    saveDb(db);

    const postComments = db.comments
      .filter((c) => c.post_id === newPost.post_id)
      .map((c) => {
        const cu = db.users.find((u) => u.user_id === c.user_id) || randomBot || {};
        return {
          comment_id: c.comment_id,
          content: c.content,
          created_at: c.created_at,
          user_id: c.user_id,
          first_name: cu.first_name || "User",
          last_name: cu.last_name || "",
          role: cu.role || "user",
          profile_pic: cu.profile_pic || makeAvatar("User"),
        };
      });

    return {
      status: true,
      post: {
        post_id: newPost.post_id,
        user_id: current.user_id,
        first_name: current.first_name,
        last_name: current.last_name,
        author_role: current.role,
        profile_pic: current.profile_pic,
        description: newPost.description,
        pictureUrl: newPost.image_url,
        created_at: newPost.created_at,
        likes: newPost.likes.length,
        comments: postComments.length,
        comments_list: postComments,
        share: 0,
        saved: 0,
        liked_by_me: false,
        saved_by_me: false,
      },
    };
  },

  deletePost(postId) {
    const db = loadDb();
    db.posts = db.posts.filter((p) => p.post_id !== postId);
    db.comments = db.comments.filter((c) => c.post_id !== postId);
    saveDb(db);
    return { status: true, deleted_id: postId };
  },

  toggleLike(postId) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const post = db.posts.find((p) => p.post_id === postId);
    if (!post) return { status: false, message: "Post not found" };
    const exists = post.likes.includes(current.user_id);
    if (exists) {
      post.likes = post.likes.filter((id) => id !== current.user_id);
    } else {
      post.likes.push(current.user_id);
    }
    saveDb(db);
    return { status: true, liked: !exists, likes: post.likes.length };
  },

  toggleBookmark(postId) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const post = db.posts.find((p) => p.post_id === postId);
    if (!post) return { status: false, message: "Post not found" };
    const exists = post.bookmarks.includes(current.user_id);
    if (exists) {
      post.bookmarks = post.bookmarks.filter((id) => id !== current.user_id);
    } else {
      post.bookmarks.push(current.user_id);
    }
    saveDb(db);
    return { status: true, saved: !exists, saved_count: post.bookmarks.length };
  },

  addComment(postId, content, parentId = null) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const comment = {
      comment_id: db.nextCommentId++,
      post_id: postId,
      user_id: current.user_id,
      parent_id: parentId,
      content,
      created_at: new Date().toISOString(),
    };
    db.comments.push(comment);
    saveDb(db);
    return {
      status: true,
      comment: {
        ...comment,
        first_name: current.first_name,
        last_name: current.last_name,
        role: current.role,
        profile_pic: current.profile_pic,
      },
    };
  },

  // ================= FRIENDS & REQUESTS & BLOCKING =================
  getPeopleAndRequests() {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const uid = current.user_id;
    const blockedByMe = new Set(
      (db.blockedPairs || []).filter((b) => b.blocker_id === uid).map((b) => b.blocked_id)
    );
    const blockedMe = new Set(
      (db.blockedPairs || []).filter((b) => b.blocked_id === uid).map((b) => b.blocker_id)
    );

    const people = db.users
      .filter(
        (u) =>
          u.user_id !== uid &&
          u.status === "active" &&
          !blockedByMe.has(u.user_id) &&
          !blockedMe.has(u.user_id)
      )
      .map((u) => {
        const req = db.friendRequests.find(
          (r) =>
            (r.sender_id === uid && r.receiver_id === u.user_id) ||
            (r.sender_id === u.user_id && r.receiver_id === uid)
        );
        let relation = "none";
        if (req) {
          if (req.status === "accepted") relation = "friends";
          else if (req.status === "pending" && req.sender_id === uid) relation = "sent";
          else if (req.status === "pending" && req.receiver_id === uid) relation = "received";
        }
        return {
          ...sanitize(u),
          relation,
          request_id: req?.id || null,
        };
      });

    const blockedUsers = db.users
      .filter((u) => blockedByMe.has(u.user_id))
      .map((u) => sanitize(u));

    return { status: true, people, blockedUsers, friendRequests: db.friendRequests };
  },

  blockUser(targetId) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    db.blockedPairs = db.blockedPairs || [];
    const exists = db.blockedPairs.some(
      (b) => b.blocker_id === current.user_id && b.blocked_id === targetId
    );
    if (!exists) {
      db.blockedPairs.push({ blocker_id: current.user_id, blocked_id: targetId });
    }
    db.friendRequests = db.friendRequests.filter(
      (r) =>
        !(
          (r.sender_id === current.user_id && r.receiver_id === targetId) ||
          (r.sender_id === targetId && r.receiver_id === current.user_id)
        )
    );
    saveDb(db);
    return { status: true };
  },

  unblockUser(targetId) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    db.blockedPairs = (db.blockedPairs || []).filter(
      (b) => !(b.blocker_id === current.user_id && b.blocked_id === targetId)
    );
    saveDb(db);
    return { status: true };
  },

  sendFriendRequest(receiverId) {
    const current = getCurrentUserFromStorage();
    if (!current) return { status: false, message: "Unauthorized" };
    const db = loadDb();
    const autoAccept = isBotUser(receiverId);
    const exists = db.friendRequests.find(
      (r) =>
        (r.sender_id === current.user_id && r.receiver_id === receiverId) ||
        (r.sender_id === receiverId && r.receiver_id === current.user_id)
    );
    if (exists) {
      exists.status = autoAccept ? "accepted" : "pending";
      exists.sender_id = current.user_id;
      exists.receiver_id = receiverId;
    } else {
      db.friendRequests.push({
        id: db.nextRequestId++,
        sender_id: current.user_id,
        receiver_id: receiverId,
        status: autoAccept ? "accepted" : "pending",
        created_at: new Date().toISOString(),
      });
    }
    saveDb(db);
    return { status: true, autoAccepted: autoAccept };
  },

  respondFriendRequest(requestId, action) {
    const db = loadDb();
    if (action === "cancel" || action === "reject") {
      db.friendRequests = db.friendRequests.filter((r) => r.id !== requestId);
    } else if (action === "accept") {
      const req = db.friendRequests.find((r) => r.id === requestId);
      if (req) req.status = "accepted";
    }
    saveDb(db);
    return { status: true };
  },

  // ================= STRICT PRIVATE MESSAGES =================
  getMessages(peerId) {
    const current = getCurrentUserFromStorage();
    if (!current || !current.user_id) {
      return { status: false, message: "Unauthorized" };
    }
    const db = loadDb();
    const uid = current.user_id;

    // Strictly return ONLY messages between the logged-in user and peerId
    const thread = db.messages
      .filter(
        (m) =>
          (m.sender_id === uid && m.receiver_id === peerId) ||
          (m.sender_id === peerId && m.receiver_id === uid)
      )
      .sort((a, b) => a.id - b.id);

    return { status: true, messages: thread };
  },

  sendMessage(receiverId, content) {
    const current = getCurrentUserFromStorage();
    if (!current || !current.user_id) {
      return { status: false, message: "Unauthorized" };
    }
    const db = loadDb();
    const msg = {
      id: db.nextMessageId++,
      sender_id: current.user_id,
      receiver_id: receiverId,
      content: content.trim(),
      created_at: new Date().toISOString(),
    };
    db.messages.push(msg);

    let botReply = null;
    if (isBotUser(receiverId)) {
      const bot = db.users.find((u) => u.user_id === receiverId);
      botReply = {
        id: db.nextMessageId++,
        sender_id: receiverId,
        receiver_id: current.user_id,
        content: generateBotChatReply(content, bot?.first_name || "Friend"),
        created_at: new Date(Date.now() + 500).toISOString(),
      };
      db.messages.push(botReply);
    }

    saveDb(db);
    return { status: true, message: msg, botReply };
  },

  // ================= ADMIN =================
  getAdminStats() {
    const db = loadDb();
    const totalLikes = db.posts.reduce((acc, p) => acc + p.likes.length, 0);
    return {
      status: true,
      stats: {
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => u.status === "active").length,
        bannedUsers: db.users.filter((u) => u.status === "banned").length,
        adminUsers: db.users.filter((u) => u.role === "admin").length,
        totalPosts: db.posts.length,
        totalComments: db.comments.length,
        totalLikes,
      },
    };
  },

  getAdminUsers() {
    const db = loadDb();
    return {
      status: true,
      users: db.users.map((u) => ({
        ...sanitize(u),
        post_count: db.posts.filter((p) => p.user_id === u.user_id).length,
        comment_count: db.comments.filter((c) => c.user_id === u.user_id).length,
      })),
    };
  },

  updateAdminUser(userId, payload) {
    const db = loadDb();
    const idx = db.users.findIndex((u) => u.user_id === userId);
    if (idx === -1) return { status: false, message: "User not found" };
    db.users[idx] = { ...db.users[idx], ...payload };
    saveDb(db);
    return { status: true, user: sanitize(db.users[idx]) };
  },

  deleteAdminUser(userId) {
    const db = loadDb();
    db.users = db.users.filter((u) => u.user_id !== userId);
    db.posts = db.posts.filter((p) => p.user_id !== userId);
    db.comments = db.comments.filter((c) => c.user_id !== userId);
    db.friendRequests = db.friendRequests.filter(
      (r) => r.sender_id !== userId && r.receiver_id !== userId
    );
    db.messages = db.messages.filter(
      (m) => m.sender_id !== userId && m.receiver_id !== userId
    );
    saveDb(db);
    return { status: true, deleted_id: userId };
  },

  getAdminPosts() {
    return this.getPosts();
  },
};
