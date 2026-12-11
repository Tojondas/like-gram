# Like Gram

A modern, responsive social media web application built with **React**, **Tailwind CSS**, and **Supabase** (with a built-in local fallback), featuring a separate **Admin Dashboard**.

## Features
- **Authentication**: Sign up & log in with email/phone and password, Forgot Password, and Show/Hide password toggle.
- **News Feed**: Create posts with text, emojis, and uploaded photos or image URLs; like, comment, reply to comments, and save posts.
- **Personal Profiles**: Cover photo upload, profile editing (bio, DOB, work, location, interests), and public profile viewing.
- **Friends & Private Messaging**: Search any user account, send/accept friend requests, block/unblock users, and chat privately 1-on-1.
- **Light & Dark Mode**: True black dark mode and clean light mode toggle.
- **Admin Dashboard**: Protected `/admin/login` portal to manage users and moderate posts.

## Quick Start

1. **Install & Run**:
   ```bash
   cd "Like gram"
   npm install
   npm run dev
   ```

2. **Connect Supabase**:
   - Run `Like gram/supabase/schema.sql` in your **Supabase SQL Editor**.
   - Create `Like gram/.env` with your keys:
     ```env
     VITE_SUPABASE_URL=your-supabase-url
     VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
     VITE_ADMIN_PASSCODE=your-admin-passcode
     ```

3. **Admin Access**:
   - Sign up in the app, then promote your account in Supabase SQL Editor:
     ```sql
     UPDATE public.profiles SET role = 'admin' WHERE email = 'your-email@example.com';
     ```
   - Log in at `/admin/login`.