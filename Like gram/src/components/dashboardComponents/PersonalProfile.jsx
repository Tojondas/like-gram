import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CreatePost from "./CreatePost";
import CardGroup from "./CardGroup";
import ImageCropModal from "../common/ImageCropModal";
import {
  CameraIcon,
  PencilIcon,
  EyeIcon,
  AcademicCapIcon,
  HomeIcon,
  MapPinIcon,
  ClockIcon,
  PhotoIcon,
  VideoCameraIcon,
  ArrowLeftIcon,
  UserPlusIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  NoSymbolIcon,
  CheckIcon,
  XMarkIcon,
  ArrowDownTrayIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";
import { CheckBadgeIcon } from "@heroicons/react/24/solid";
import { toast } from "react-toastify";

export default function PersonalProfile({
  user: currentUser,
  profileUser,
  posts,
  setPosts,
  people,
  onOpenEditProfile,
  onUpdateCover,
  onUpdateAvatar,
  uploadingMedia = false,
  onPostUpdated,
  onPostDeleted,
  onMessageUser,
  onAddFriend,
  onRespondRequest,
  onBlockUser,
  onNavigateTab,
}) {
  const targetUser = profileUser || currentUser;
  const isOwnProfile = targetUser.user_id === currentUser.user_id;

  const [profileTab, setProfileTab] = useState("posts"); // posts | about | friends | photos | videos
  const [viewAsPublic, setViewAsPublic] = useState(false);
  const coverInputRef = useRef(null);

  const userPosts = posts.filter((p) => p.user_id === targetUser.user_id);
  const userPhotos = userPosts.filter((p) => Boolean(p.pictureUrl));
  const myFriends = people.filter((p) => p.relation === "friends");

  const interestsList = (
    targetUser.interests || "Technology, Photography, Travel, Music, Coding, Gaming"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const joinedDate = targetUser.created_at
    ? new Date(targetUser.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : "Jan 2025";

  const [cropCoverSrc, setCropCoverSrc] = useState("");
  const [cropAvatarSrc, setCropAvatarSrc] = useState("");
  const [lightboxPhoto, setLightboxPhoto] = useState(null); // { url, title } or { items: [...], index }
  const avatarInputRef = useRef(null);
  const touchStartXRef = useRef(null);

  const lightboxItems = lightboxPhoto?.items || (lightboxPhoto ? [lightboxPhoto] : []);
  const lightboxIndex = lightboxPhoto?.items ? lightboxPhoto.index || 0 : 0;
  const activeLightboxItem = lightboxItems[lightboxIndex] || null;
  const hasLightboxGallery = lightboxItems.length > 1;

  const goLightboxPrev = () => {
    if (!hasLightboxGallery) return;
    setLightboxPhoto((prev) => {
      if (!prev?.items) return prev;
      const nextIdx = (prev.index - 1 + prev.items.length) % prev.items.length;
      return { ...prev, index: nextIdx };
    });
  };

  const goLightboxNext = () => {
    if (!hasLightboxGallery) return;
    setLightboxPhoto((prev) => {
      if (!prev?.items) return prev;
      const nextIdx = (prev.index + 1) % prev.items.length;
      return { ...prev, index: nextIdx };
    });
  };

  useEffect(() => {
    if (!lightboxPhoto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLightboxPhoto(null);
      else if (e.key === "ArrowLeft") {
        setLightboxPhoto((prev) =>
          prev?.items
            ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
            : prev
        );
      } else if (e.key === "ArrowRight") {
        setLightboxPhoto((prev) =>
          prev?.items
            ? { ...prev, index: (prev.index + 1) % prev.items.length }
            : prev
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxPhoto]);

  const handleCoverFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      e.target.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Cover photo must be under 20MB");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropCoverSrc(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      e.target.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Profile photo must be under 20MB");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropAvatarSrc(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const tabs = [
    { id: "posts", label: "Posts" },
    { id: "about", label: "About" },
    ...(isOwnProfile ? [{ id: "friends", label: `Friends (${myFriends.length})` }] : []),
    { id: "photos", label: `Photos (${userPhotos.length})` },
    { id: "videos", label: "Videos" },
  ];

  const showOwnerControls = isOwnProfile && !viewAsPublic;
  const relation = targetUser.relation || "none";

  return (
    <div className="space-y-4">
      {!isOwnProfile && (
        <button
          type="button"
          onClick={() => onNavigateTab("all")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#111111] border border-[#E4E6EB] dark:border-neutral-800 px-3.5 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-neutral-900 transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to Feed
        </button>
      )}

      {/* Cover + Profile Header Card */}
      <div className="rounded-none sm:rounded-2xl glass-card border-x-0 sm:border-x overflow-hidden">
        {/* Cover Photo */}
        <div className="relative aspect-[3/1] min-h-[160px] max-h-64 w-full bg-gradient-to-r from-[#0866FF] via-[#3B82F6] to-[#60A5FA] overflow-hidden">
          {targetUser.cover_pic ? (
            <img
              src={targetUser.cover_pic}
              alt="Cover"
              onClick={() =>
                setLightboxPhoto({
                  url: targetUser.cover_pic,
                  title: `${targetUser.first_name} ${targetUser.last_name} · Cover Photo`,
                })
              }
              title="Click to view cover photo"
              className="h-full w-full object-cover cursor-pointer hover:opacity-95 transition"
            />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(255,255,255,0.28),_transparent_55%)]" />
          )}

          {showOwnerControls && (
            <>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingMedia}
                onClick={() => coverInputRef.current?.click()}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1C1E21]/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1C1E21] transition disabled:opacity-60"
              >
                <CameraIcon className="h-4 w-4" />
                {uploadingMedia ? "Uploading..." : "Change Cover"}
              </button>
            </>
          )}
        </div>

        {/* Avatar + Name + Action Buttons */}
        <div className="px-4 sm:px-6 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="relative h-24 w-24 sm:h-32 sm:w-32 rounded-full ring-4 ring-white dark:ring-[#111111] bg-white dark:bg-[#111111] shrink-0">
                <img
                  src={targetUser.profile_pic}
                  alt={targetUser.first_name}
                  onClick={() => {
                    if (targetUser.profile_pic) {
                      setLightboxPhoto({
                        url: targetUser.profile_pic,
                        title: `${targetUser.first_name} ${targetUser.last_name} · Profile Photo`,
                      });
                    }
                  }}
                  title="Click to view profile photo"
                  className="h-full w-full rounded-full object-cover cursor-pointer hover:opacity-95 transition"
                />
                {showOwnerControls && onUpdateAvatar ? (
                  <>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingMedia}
                      onClick={() => avatarInputRef.current?.click()}
                      title="Change Profile Photo"
                      className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#0866FF] text-white ring-2 ring-white hover:bg-[#0756DB] transition disabled:opacity-60"
                    >
                      <CameraIcon className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <span className="absolute bottom-1.5 right-1.5 h-4 w-4 rounded-full bg-[#31A24C] ring-2 ring-white dark:ring-[#111111]" />
                )}
              </div>

              <div className="pt-1 sm:pb-1">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#111827] dark:text-white">
                    {targetUser.first_name} {targetUser.last_name}
                  </h1>
                </div>
                <p className="text-xs font-semibold text-[#65676B] dark:text-neutral-400 mt-0.5">
                  {isOwnProfile ? `${myFriends.length} Friends · ` : ""}
                  {userPosts.length} Posts
                </p>
                {targetUser.bio && (
                  <p className="text-xs text-[#111827] dark:text-neutral-200 mt-1 max-w-lg">
                    {targetUser.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isOwnProfile ? (
                <>
                  {!viewAsPublic && (
                    <button
                      type="button"
                      onClick={onOpenEditProfile}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0866FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0756DB] transition"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                      Edit Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewAsPublic((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      viewAsPublic
                        ? "bg-[#1C1E21] text-white"
                        : "bg-[#E4E6EB] dark:bg-neutral-800 text-[#111827] dark:text-white hover:bg-[#D8DADF] dark:hover:bg-neutral-700"
                    }`}
                  >
                    <EyeIcon className="h-4 w-4" />
                    {viewAsPublic ? "Exit View As" : "View as"}
                  </button>
                </>
              ) : (
                <>
                  {relation === "friends" ? (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E7F3FF] dark:bg-blue-950/60 px-3.5 py-2 text-xs font-semibold text-[#0866FF] dark:text-blue-400">
                        <CheckIcon className="h-4 w-4" />
                        Friends
                      </span>
                      {onRespondRequest && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Unfriend ${targetUser.first_name} ${targetUser.last_name}?`)) {
                              onRespondRequest(targetUser.request_id, "unfriend", targetUser.first_name);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-semibold text-[#65676B] dark:text-neutral-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 transition-colors"
                        >
                          Unfriend
                        </button>
                      )}
                    </div>
                  ) : relation === "sent" ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#E4E6EB] dark:bg-neutral-800 px-3.5 py-2 text-xs font-semibold text-[#65676B] dark:text-neutral-300">
                      Requested
                    </span>
                  ) : relation === "received" && onRespondRequest ? (
                    <button
                      type="button"
                      onClick={() =>
                        onRespondRequest(targetUser.request_id, "accept", targetUser.first_name)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0866FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0756DB]"
                    >
                      Confirm Request
                    </button>
                  ) : (
                    onAddFriend && (
                      <button
                        type="button"
                        onClick={() => onAddFriend(targetUser)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0866FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0756DB]"
                      >
                        <UserPlusIcon className="h-4 w-4" />
                        Add Friend
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => onMessageUser(targetUser)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E4E6EB] dark:bg-neutral-800 px-3.5 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#D8DADF] dark:hover:bg-neutral-700"
                  >
                    <ChatBubbleOvalLeftEllipsisIcon className="h-4 w-4 text-[#0866FF]" />
                    Message
                  </button>

                  {onBlockUser && (
                    <button
                      type="button"
                      onClick={() =>
                        onBlockUser(
                          targetUser.user_id,
                          `${targetUser.first_name} ${targetUser.last_name}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-100"
                    >
                      <NoSymbolIcon className="h-4 w-4" />
                      Block
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Profile Sub-Tabs */}
          <div className="mt-5 pt-1 border-t border-[#E4E6EB] dark:border-neutral-800 flex items-center gap-1 overflow-x-auto">
            {tabs.map((t) => {
              const active = profileTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  className={`shrink-0 px-4 py-2.5 text-xs font-semibold border-b-[3px] transition ${
                    active
                      ? "border-[#0866FF] text-[#0866FF]"
                      : "border-transparent text-[#65676B] dark:text-neutral-300 hover:bg-[#F0F2F5] dark:hover:bg-neutral-900 rounded-t-lg"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Profile Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: About Me Card */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-4 shadow-xs transition-colors duration-150">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#111827] dark:text-white">About Me</h2>
              {showOwnerControls && (
                <button
                  type="button"
                  onClick={onOpenEditProfile}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866FF] hover:underline"
                >
                  <PencilIcon className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            </div>

            <div className="space-y-2.5 text-xs text-[#111827] dark:text-neutral-200">
              <div className="flex items-center gap-2.5">
                <AcademicCapIcon className="h-4 w-4 text-[#65676B] dark:text-neutral-400 shrink-0" />
                <span>{targetUser.work || "Member at Like Gram"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <HomeIcon className="h-4 w-4 text-[#65676B] dark:text-neutral-400 shrink-0" />
                <span>Lives in {targetUser.location || "Not specified"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPinIcon className="h-4 w-4 text-[#65676B] dark:text-neutral-400 shrink-0" />
                <span>From {targetUser.hometown || "Not specified"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ClockIcon className="h-4 w-4 text-[#65676B] dark:text-neutral-400 shrink-0" />
                <span>Joined on {joinedDate}</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#F0F2F5] dark:border-neutral-800">
              <h3 className="text-xs font-bold text-[#111827] dark:text-white mb-2">Interests</h3>
              <div className="flex flex-wrap gap-1.5">
                {interestsList.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#E7F3FF] dark:bg-blue-950/60 px-3 py-1 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Profile Tab Content */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {profileTab === "posts" && (
            <>
              {showOwnerControls && <CreatePost user={currentUser} setPosts={setPosts} />}
              <CardGroup
                posts={userPosts}
                user={currentUser}
                onPostUpdated={onPostUpdated}
                onPostDeleted={onPostDeleted}
                onMessageUser={onMessageUser}
                onBlockUser={onBlockUser}
              />
            </>
          )}

          {profileTab === "about" && (
            <div className="rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#F0F2F5] dark:border-neutral-800">
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Personal Information
                </h3>
                {showOwnerControls && (
                  <button
                    type="button"
                    onClick={onOpenEditProfile}
                    className="text-xs font-semibold text-[#0866FF] hover:underline"
                  >
                    Update Info
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-[#F0F2F5] dark:bg-neutral-900 p-3">
                  <div className="text-[#65676B] dark:text-neutral-400">Full Name</div>
                  <div className="font-bold text-[#111827] dark:text-white mt-0.5">
                    {targetUser.first_name} {targetUser.last_name}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F0F2F5] dark:bg-neutral-900 p-3">
                  <div className="text-[#65676B] dark:text-neutral-400">Email</div>
                  <div className="font-bold text-[#111827] dark:text-white mt-0.5 truncate">
                    {targetUser.email}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F0F2F5] dark:bg-neutral-900 p-3">
                  <div className="text-[#65676B] dark:text-neutral-400">Phone</div>
                  <div className="font-bold text-[#111827] dark:text-white mt-0.5">
                    {targetUser.phone || "Not set"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F0F2F5] dark:bg-neutral-900 p-3">
                  <div className="text-[#65676B] dark:text-neutral-400">Date of Birth</div>
                  <div className="font-bold text-[#111827] dark:text-white mt-0.5">
                    {targetUser.dob || "Not set"}
                  </div>
                </div>
              </div>
            </div>
          )}

          {profileTab === "friends" && isOwnProfile && (
            <div className="rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Friends ({myFriends.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("friends")}
                  className="text-xs font-semibold text-[#0866FF] hover:underline"
                >
                  Find Friends →
                </button>
              </div>
              {myFriends.length === 0 ? (
                <p className="text-xs text-[#65676B] dark:text-neutral-400">
                  No friends added yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {myFriends.map((f) => (
                    <div
                      key={f.user_id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E6EB] dark:border-neutral-800 p-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={f.profile_pic}
                          alt={f.first_name}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                        <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                          {f.first_name} {f.last_name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onMessageUser(f)}
                        className="rounded-lg bg-[#E7F3FF] dark:bg-blue-950/60 px-2.5 py-1 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE]"
                      >
                        Message
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {profileTab === "photos" && (
            <div className="rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-3">
                Photos ({userPhotos.length})
              </h3>
              {userPhotos.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#65676B] dark:text-neutral-400">
                  <PhotoIcon className="h-8 w-8 mx-auto text-[#BEC3C9] mb-2" />
                  No photos posted yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {userPhotos.map((p, idx) => (
                    <button
                      key={p.post_id}
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          items: userPhotos.map((item, i) => ({
                            url: item.pictureUrl,
                            title: `${targetUser.first_name} ${targetUser.last_name} · Photo ${i + 1} of ${userPhotos.length}`,
                            caption: item.description || "",
                          })),
                          index: idx,
                        })
                      }
                      className="group relative h-32 sm:h-36 w-full rounded-xl overflow-hidden border border-[#DCE6F7] dark:border-neutral-800 bg-[#F8FAFC] dark:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#0866FF]"
                    >
                      <img
                        src={p.pictureUrl}
                        alt={p.description || "Uploaded photo"}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {profileTab === "videos" && (
            <div className="rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-8 text-center shadow-xs">
              <VideoCameraIcon className="h-8 w-8 mx-auto text-[#BEC3C9] mb-2" />
              <p className="text-xs font-semibold text-[#111827] dark:text-white">
                No videos yet
              </p>
              <p className="text-xs text-[#65676B] dark:text-neutral-400 mt-1">
                Videos shared will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
      <ImageCropModal
        isOpen={Boolean(cropCoverSrc)}
        imageSrc={cropCoverSrc}
        mode="cover"
        onCancel={() => {
          setCropCoverSrc("");
          if (coverInputRef.current) coverInputRef.current.value = "";
        }}
        onCropComplete={(cropped) => {
          setCropCoverSrc("");
          if (coverInputRef.current) coverInputRef.current.value = "";
          onUpdateCover(cropped);
        }}
      />
      <ImageCropModal
        isOpen={Boolean(cropAvatarSrc)}
        imageSrc={cropAvatarSrc}
        mode="avatar"
        onCancel={() => {
          setCropAvatarSrc("");
          if (avatarInputRef.current) avatarInputRef.current.value = "";
        }}
        onCropComplete={(cropped) => {
          setCropAvatarSrc("");
          if (avatarInputRef.current) avatarInputRef.current.value = "";
          if (onUpdateAvatar) onUpdateAvatar(cropped);
        }}
      />

      {/* Full-Screen Photo & Gallery Viewer */}
      {activeLightboxItem &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeLightboxItem.title}
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxPhoto(null);
            }}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null || !hasLightboxGallery) return;
              const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
              const diff = touchStartXRef.current - endX;
              touchStartXRef.current = null;
              if (diff > 45) goLightboxNext();
              else if (diff < -45) goLightboxPrev();
            }}
            className="fixed inset-0 z-[9999] flex flex-col bg-black/95 backdrop-blur-xs select-none"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 text-white">
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition"
              >
                <ArrowLeftIcon className="h-4 w-4" />
                Back
              </button>
              <p className="text-xs sm:text-sm font-bold truncate">
                {activeLightboxItem.title}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeLightboxItem.url}
                  download="likegram-photo.jpg"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition"
                  title="Download Photo"
                  aria-label="Download Photo"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition"
                  title="Close"
                  aria-label="Close"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxPhoto(null);
              }}
              className="relative flex-1 min-h-0 flex items-center justify-center p-3 sm:p-8"
            >
              {hasLightboxGallery && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goLightboxPrev();
                  }}
                  aria-label="Previous photo"
                  className="absolute left-2 sm:left-5 z-10 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white transition"
                >
                  <ChevronLeftIcon className="h-6 w-6" />
                </button>
              )}

              <img
                src={activeLightboxItem.url}
                alt={activeLightboxItem.title}
                className="max-h-[80dvh] max-w-full rounded-xl object-contain"
              />

              {hasLightboxGallery && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goLightboxNext();
                  }}
                  aria-label="Next photo"
                  className="absolute right-2 sm:right-5 z-10 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white transition"
                >
                  <ChevronRightIcon className="h-6 w-6" />
                </button>
              )}
            </div>

            {(activeLightboxItem.caption || hasLightboxGallery) && (
              <div className="px-4 py-3 border-t border-white/10 text-center text-white space-y-1">
                {activeLightboxItem.caption && (
                  <p className="text-xs sm:text-sm text-white/90 max-w-2xl mx-auto line-clamp-2">
                    {activeLightboxItem.caption}
                  </p>
                )}
                {hasLightboxGallery && (
                  <p className="text-[11px] font-semibold text-white/60">
                    {lightboxIndex + 1} / {lightboxItems.length} · Swipe or use arrows
                  </p>
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
