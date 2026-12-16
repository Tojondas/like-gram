import http from "node:http";
import { URL } from "node:url";
import { db, initDatabase, sanitizeUser } from "./db.js";
import { createToken, hashPassword, verifyPassword, verifyToken } from "./auth.js";

const PORT = Number(process.env.PORT || 8000);

initDatabase();

function sendJson(res, statusCode, data) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || "http://localhost:5173";
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    const MAX_BYTES = 5 * 1024 * 1024;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function getAuthUser(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(payload.sub);
  if (!userRow || userRow.status === "banned") return null;
  return userRow;
}

function buildPostResponse(postRow, currentUserId) {
  const likesCount = db
    .prepare("SELECT COUNT(*) AS count FROM likes WHERE post_id = ?")
    .get(postRow.id).count;

  const commentsRows = db
    .prepare(
      `SELECT c.id AS comment_id, c.content, c.created_at,
              u.id AS user_id, u.first_name, u.last_name, u.profile_pic, u.role
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.id ASC`
    )
    .all(postRow.id);

  const savedCount = db
    .prepare("SELECT COUNT(*) AS count FROM bookmarks WHERE post_id = ?")
    .get(postRow.id).count;

  const likedByMe = currentUserId
    ? Boolean(
        db
          .prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?")
          .get(currentUserId, postRow.id)
      )
    : false;

  const savedByMe = currentUserId
    ? Boolean(
        db
          .prepare("SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?")
          .get(currentUserId, postRow.id)
      )
    : false;

  return {
    post_id: postRow.id,
    user_id: postRow.user_id,
    first_name: postRow.first_name,
    last_name: postRow.last_name,
    author_role: postRow.role,
    profile_pic:
      postRow.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${postRow.first_name} ${postRow.last_name}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    description: postRow.description,
    pictureUrl: postRow.image_url,
    created_at: postRow.created_at,
    likes: likesCount,
    comments: commentsRows.length,
    comments_list: commentsRows.map((c) => ({
      ...c,
      profile_pic:
        c.profile_pic ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${c.first_name} ${c.last_name}`
        )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    })),
    share: 0,
    saved: savedCount,
    liked_by_me: likedByMe,
    saved_by_me: savedByMe,
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 200, { ok: true });
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  try {
    // Health check
    if (method === "GET" && pathname === "/health") {
      return sendJson(res, 200, { status: true, ok: true });
    }

    // Login
    if (method === "POST" && pathname === "/login") {
      const body = await readJsonBody(req);
      const email = (body.email || "").trim().toLowerCase();
      const password = body.password || "";

      if (!email || !password) {
        return sendJson(res, 400, { status: false, message: "Email and password are required." });
      }

      const userRow = db.prepare("SELECT * FROM users WHERE LOWER(email) = ?").get(email);
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        return sendJson(res, 401, { status: false, message: "Invalid email or password." });
      }

      if (userRow.status === "banned") {
        return sendJson(res, 403, {
          status: false,
          message: "Your account has been suspended by an administrator.",
        });
      }

      const user = sanitizeUser(userRow);
      const token = createToken(user);
      return sendJson(res, 200, { status: true, user, token });
    }

    // Sign Up (/users or /signup)
    if (method === "POST" && (pathname === "/users" || pathname === "/signup")) {
      const body = await readJsonBody(req);
      const firstName = (body.first_name || "").trim();
      const lastName = (body.last_name || "").trim();
      const email = (body.email || "").trim().toLowerCase();
      const password = body.password || "";
      const gender = (body.gender || "others").trim();

      if (!firstName || !lastName || !email || !password) {
        return sendJson(res, 400, { status: false, message: "All required fields must be filled." });
      }

      if (password.length < 6) {
        return sendJson(res, 400, {
          status: false,
          message: "Password must be at least 6 characters.",
        });
      }

      const existing = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(email);
      if (existing) {
        return sendJson(res, 409, {
          status: false,
          message: "An account with this email already exists.",
        });
      }

      const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${firstName} ${lastName}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`;

      const result = db
        .prepare(
          `INSERT INTO users (first_name, last_name, email, password_hash, gender, role, status, profile_pic)
           VALUES (?, ?, ?, ?, ?, 'user', 'active', ?)`
        )
        .run(firstName, lastName, email, hashPassword(password), gender, avatarUrl);

      const newRow = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(result.lastInsertRowid));
      const user = sanitizeUser(newRow);
      const token = createToken(user);
      return sendJson(res, 201, { status: true, user, token });
    }

    // Current user profile
    if (method === "GET" && pathname === "/me") {
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { status: false, message: "Unauthorized" });
      }
      return sendJson(res, 200, { status: true, user: sanitizeUser(authUser) });
    }

    if (method === "PATCH" && pathname === "/me") {
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { status: false, message: "Unauthorized" });
      }
      const body = await readJsonBody(req);
      const firstName = (body.first_name ?? authUser.first_name).trim();
      const lastName = (body.last_name ?? authUser.last_name).trim();
      const bio = (body.bio ?? authUser.bio).trim();
      const profilePic = (body.profile_pic ?? authUser.profile_pic).trim();
      const coverPic = (body.cover_pic ?? authUser.cover_pic ?? "").trim();

      db.prepare(
        "UPDATE users SET first_name = ?, last_name = ?, bio = ?, profile_pic = ?, cover_pic = ? WHERE id = ?"
      ).run(
        firstName || authUser.first_name,
        lastName || authUser.last_name,
        bio,
        profilePic,
        coverPic,
        authUser.id
      );

      const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(authUser.id);
      return sendJson(res, 200, { status: true, user: sanitizeUser(updated) });
    }

    // Get Posts
    if (method === "GET" && pathname === "/posts") {
      const authUser = getAuthUser(req);
      const q = (parsedUrl.searchParams.get("q") || "").trim().toLowerCase();
      const onlySaved = parsedUrl.searchParams.get("saved") === "true";

      let rows = db
        .prepare(
          `SELECT p.*, u.first_name, u.last_name, u.profile_pic, u.role
           FROM posts p
           JOIN users u ON u.id = p.user_id
           WHERE u.status = 'active'
           ORDER BY p.id DESC`
        )
        .all();

      if (q) {
        rows = rows.filter(
          (r) =>
            r.description.toLowerCase().includes(q) ||
            `${r.first_name} ${r.last_name}`.toLowerCase().includes(q)
        );
      }

      let posts = rows.map((r) => buildPostResponse(r, authUser?.id));
      if (onlySaved && authUser) {
        posts = posts.filter((p) => p.saved_by_me);
      }

      return sendJson(res, 200, { status: true, posts });
    }

    // Create Post
    if (method === "POST" && pathname === "/posts") {
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { status: false, message: "Please log in to create a post." });
      }
      const body = await readJsonBody(req);
      const description = (body.description || "").trim();
      const imageUrl = body.image_url ? String(body.image_url).trim() : null;

      if (!description && !imageUrl) {
        return sendJson(res, 400, { status: false, message: "Post content cannot be empty." });
      }

      const result = db
        .prepare("INSERT INTO posts (user_id, description, image_url) VALUES (?, ?, ?)")
        .run(authUser.id, description, imageUrl);

      const newRow = db
        .prepare(
          `SELECT p.*, u.first_name, u.last_name, u.profile_pic, u.role
           FROM posts p JOIN users u ON u.id = p.user_id
           WHERE p.id = ?`
        )
        .get(Number(result.lastInsertRowid));

      return sendJson(res, 201, {
        status: true,
        post: buildPostResponse(newRow, authUser.id),
      });
    }

    // Post actions: /posts/:id, /posts/:id/like, /posts/:id/bookmark, /posts/:id/comments
    const postMatch = pathname.match(/^\/posts\/(\d+)(?:\/(like|bookmark|comments))?$/);
    if (postMatch) {
      const postId = Number(postMatch[1]);
      const action = postMatch[2];
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { status: false, message: "Unauthorized" });
      }

      const postRow = db.prepare("SELECT * FROM posts WHERE id = ?").get(postId);
      if (!postRow) {
        return sendJson(res, 404, { status: false, message: "Post not found" });
      }

      if (method === "DELETE" && !action) {
        if (postRow.user_id !== authUser.id && authUser.role !== "admin") {
          return sendJson(res, 403, { status: false, message: "Forbidden" });
        }
        db.prepare("DELETE FROM posts WHERE id = ?").run(postId);
        return sendJson(res, 200, { status: true, deleted_id: postId });
      }

      if (method === "POST" && action === "like") {
        const exists = db
          .prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?")
          .get(authUser.id, postId);
        if (exists) {
          db.prepare("DELETE FROM likes WHERE user_id = ? AND post_id = ?").run(authUser.id, postId);
        } else {
          db.prepare("INSERT INTO likes (user_id, post_id) VALUES (?, ?)").run(authUser.id, postId);
        }
        const count = db.prepare("SELECT COUNT(*) AS count FROM likes WHERE post_id = ?").get(postId).count;
        return sendJson(res, 200, { status: true, liked: !exists, likes: count });
      }

      if (method === "POST" && action === "bookmark") {
        const exists = db
          .prepare("SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?")
          .get(authUser.id, postId);
        if (exists) {
          db.prepare("DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?").run(
            authUser.id,
            postId
          );
        } else {
          db.prepare("INSERT INTO bookmarks (user_id, post_id) VALUES (?, ?)").run(
            authUser.id,
            postId
          );
        }
        const count = db
          .prepare("SELECT COUNT(*) AS count FROM bookmarks WHERE post_id = ?")
          .get(postId).count;
        return sendJson(res, 200, { status: true, saved: !exists, saved_count: count });
      }

      if (method === "POST" && action === "comments") {
        const body = await readJsonBody(req);
        const content = (body.content || "").trim();
        if (!content) {
          return sendJson(res, 400, { status: false, message: "Comment cannot be empty." });
        }
        const result = db
          .prepare("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)")
          .run(postId, authUser.id, content);

        const comment = db
          .prepare(
            `SELECT c.id AS comment_id, c.content, c.created_at,
                    u.id AS user_id, u.first_name, u.last_name, u.profile_pic, u.role
             FROM comments c
             JOIN users u ON u.id = c.user_id
             WHERE c.id = ?`
          )
          .get(Number(result.lastInsertRowid));

        return sendJson(res, 201, { status: true, comment });
      }
    }

    // ================= ADMIN ROUTES =================
    if (pathname.startsWith("/admin")) {
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { status: false, message: "Unauthorized" });
      }
      if (authUser.role !== "admin") {
        return sendJson(res, 403, { status: false, message: "Admin access required." });
      }

      if (method === "GET" && pathname === "/admin/stats") {
        const totalUsers = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
        const activeUsers = db
          .prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'active'")
          .get().count;
        const bannedUsers = db
          .prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'banned'")
          .get().count;
        const adminUsers = db
          .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
          .get().count;
        const totalPosts = db.prepare("SELECT COUNT(*) AS count FROM posts").get().count;
        const totalComments = db.prepare("SELECT COUNT(*) AS count FROM comments").get().count;
        const totalLikes = db.prepare("SELECT COUNT(*) AS count FROM likes").get().count;

        return sendJson(res, 200, {
          status: true,
          stats: {
            totalUsers,
            activeUsers,
            bannedUsers,
            adminUsers,
            totalPosts,
            totalComments,
            totalLikes,
          },
        });
      }

      if (method === "GET" && pathname === "/admin/users") {
        const users = db
          .prepare(
            `SELECT u.*,
                    (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS post_count,
                    (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id) AS comment_count
             FROM users u
             ORDER BY u.id DESC`
          )
          .all()
          .map((u) => ({
            ...sanitizeUser(u),
            post_count: u.post_count,
            comment_count: u.comment_count,
          }));
        return sendJson(res, 200, { status: true, users });
      }

      const adminUserMatch = pathname.match(/^\/admin\/users\/(\d+)$/);
      if (adminUserMatch) {
        const targetId = Number(adminUserMatch[1]);
        const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(targetId);
        if (!targetUser) {
          return sendJson(res, 404, { status: false, message: "User not found" });
        }

        if (method === "PATCH") {
          const body = await readJsonBody(req);
          if (targetId === authUser.id && (body.status === "banned" || body.role === "user")) {
            return sendJson(res, 400, {
              status: false,
              message: "You cannot ban or demote your own admin account.",
            });
          }
          const nextRole = body.role === "admin" || body.role === "user" ? body.role : targetUser.role;
          const nextStatus =
            body.status === "active" || body.status === "banned" ? body.status : targetUser.status;

          db.prepare("UPDATE users SET role = ?, status = ? WHERE id = ?").run(
            nextRole,
            nextStatus,
            targetId
          );
          const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(targetId);
          return sendJson(res, 200, { status: true, user: sanitizeUser(updated) });
        }

        if (method === "DELETE") {
          if (targetId === authUser.id) {
            return sendJson(res, 400, {
              status: false,
              message: "You cannot delete your own account.",
            });
          }
          db.prepare("DELETE FROM users WHERE id = ?").run(targetId);
          return sendJson(res, 200, { status: true, deleted_id: targetId });
        }
      }

      if (method === "GET" && pathname === "/admin/posts") {
        const rows = db
          .prepare(
            `SELECT p.*, u.first_name, u.last_name, u.profile_pic, u.role
             FROM posts p
             JOIN users u ON u.id = p.user_id
             ORDER BY p.id DESC`
          )
          .all();
        const posts = rows.map((r) => buildPostResponse(r, authUser.id));
        return sendJson(res, 200, { status: true, posts });
      }

      const adminPostMatch = pathname.match(/^\/admin\/posts\/(\d+)$/);
      if (adminPostMatch && method === "DELETE") {
        const postId = Number(adminPostMatch[1]);
        db.prepare("DELETE FROM posts WHERE id = ?").run(postId);
        return sendJson(res, 200, { status: true, deleted_id: postId });
      }
    }

    return sendJson(res, 404, { status: false, message: "Endpoint not found" });
  } catch (err) {
    console.error("API Error:", err);
    return sendJson(res, 500, { status: false, message: err.message || "Internal server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Like Gram SQLite API listening at http://127.0.0.1:${PORT}`);
});
