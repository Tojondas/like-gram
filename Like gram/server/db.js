import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "./auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, "likegram.db");

export const db = new DatabaseSync(DB_PATH);

export function initDatabase() {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'others',
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'banned')),
      bio TEXT NOT NULL DEFAULT '',
      profile_pic TEXT NOT NULL DEFAULT '',
      cover_pic TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER NOT NULL,
      post_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      user_id INTEGER NOT NULL,
      post_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const userColumns = db.prepare("PRAGMA table_info(users)").all();
  if (!userColumns.some((column) => column.name === "cover_pic")) {
    db.exec("ALTER TABLE users ADD COLUMN cover_pic TEXT NOT NULL DEFAULT ''");
  }

  seedInitialData();
}

function makeAvatar(name, bg = "f59e0b") {
  const encoded = encodeURIComponent(name);
  return `https://ui-avatars.com/api/?name=${encoded}&background=${bg}&color=0b0f17&bold=true&size=128`;
}

function seedInitialData() {
  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (first_name, last_name, email, password_hash, gender, role, status, bio, profile_pic)
    VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `);

  const adminResult = insertUser.run(
    "Admin",
    "Studio",
    "admin@likegram.app",
    hashPassword("admin123"),
    "others",
    "admin",
    "Platform administrator & community curator.",
    makeAvatar("Admin Studio", "f59e0b")
  );

  const demoResult = insertUser.run(
    "Alex",
    "Rivera",
    "demo@likegram.app",
    hashPassword("demo123"),
    "male",
    "user",
    "Building cool things on the web. Coffee & code.",
    makeAvatar("Alex Rivera", "10b981")
  );

  const mayaResult = insertUser.run(
    "Maya",
    "Sen",
    "maya@likegram.app",
    hashPassword("maya123"),
    "female",
    "user",
    "Product designer & visual storyteller.",
    makeAvatar("Maya Sen", "fb7185")
  );

  const adminId = Number(adminResult.lastInsertRowid);
  const demoId = Number(demoResult.lastInsertRowid);
  const mayaId = Number(mayaResult.lastInsertRowid);

  const insertPost = db.prepare(`
    INSERT INTO posts (user_id, description, image_url, created_at)
    VALUES (?, ?, ?, datetime('now', ?))
  `);

  const p1 = insertPost.run(
    adminId,
    "Welcome to Like Gram! Connect with friends, share posts, and enjoy live likes, comments, bookmarks, and private messaging.",
    null,
    "-2 hours"
  );

  const p2 = insertPost.run(
    mayaId,
    "Just wrapped up a fresh dark-mode editorial interface. Clean typography, warm amber accents, and zero clutter make reading posts a breeze.",
    null,
    "-5 hours"
  );

  const p3 = insertPost.run(
    demoId,
    "Tip of the day: You can sign in as Admin (admin@likegram.app / admin123) to manage users, moderate posts, and inspect real-time database metrics.",
    null,
    "-1 day"
  );

  const post1Id = Number(p1.lastInsertRowid);
  const post2Id = Number(p2.lastInsertRowid);
  const post3Id = Number(p3.lastInsertRowid);

  const insertLike = db.prepare("INSERT OR IGNORE INTO likes (user_id, post_id) VALUES (?, ?)");
  insertLike.run(demoId, post1Id);
  insertLike.run(mayaId, post1Id);
  insertLike.run(adminId, post2Id);
  insertLike.run(demoId, post2Id);
  insertLike.run(mayaId, post3Id);

  const insertComment = db.prepare(
    "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)"
  );
  insertComment.run(post1Id, demoId, "Love the new dark obsidian look and fast SQLite backend!");
  insertComment.run(post2Id, adminId, "The contrast and spacing look super sharp.");
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    user_id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    email: row.email,
    gender: row.gender,
    role: row.role,
    status: row.status,
    bio: row.bio,
    cover_pic: row.cover_pic || "",
    profile_pic:
      row.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${row.first_name} ${row.last_name}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    created_at: row.created_at,
  };
}
