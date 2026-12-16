import Cards from "./Cards";

export default function CardGroup({
  posts,
  user,
  onPostUpdated,
  onPostDeleted,
  onMessageUser,
  onBlockUser,
  onViewProfile,
}) {
  if (!posts || posts.length === 0) {
    return (
      <div className="rounded-[18px] border border-dashed border-[#DCE6F7] dark:border-[#2B3B52] bg-white dark:bg-[#131D31] p-10 text-center shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <p className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">No posts found</p>
        <p className="mt-1 text-xs text-[#65676B] dark:text-[#8795A9]">
          Publish your first photo or update above.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {posts.map((post) => (
        <Cards
          key={post.post_id}
          data={post}
          user={user}
          onPostUpdated={onPostUpdated}
          onPostDeleted={onPostDeleted}
          onMessageUser={onMessageUser}
          onBlockUser={onBlockUser}
          onViewProfile={onViewProfile}
        />
      ))}
    </div>
  );
}
