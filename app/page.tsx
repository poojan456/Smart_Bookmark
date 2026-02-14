"use client";

import { useEffect, useState } from "react";
import { createClient, User } from "@supabase/supabase-js";

// Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Bookmark type
type Bookmark = {
  id: string;
  user_id: string;
  title: string;
  url: string;
  created_at: string;
};

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  // 1️⃣ Get logged-in user safely
  useEffect(() => {
    let isMounted = true;

    const getUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (isMounted) setUser(data.user);
    };
    getUser();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) setUser(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // 2️⃣ Fetch bookmarks for current user
  const fetchBookmarks = async (currentUser: User) => {
    const { data } = await supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false });

    // Wrap in setTimeout to avoid cascading render warning
    setTimeout(() => {
      if (data) setBookmarks(data as Bookmark[]);
    }, 0);
  };

  // 3️⃣ Setup realtime subscription
  useEffect(() => {
    if (!user) return;

    // Initial fetch
    fetchBookmarks(user);

    // Subscribe to realtime changes for this user
    const subscription = supabase
      .channel(`public:bookmarks_user_${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookmarks", filter: `user_id=eq.${user.id}` },
        () => fetchBookmarks(user)
      )
      .subscribe();

    // Cleanup
    return () => {
      supabase.removeChannel(subscription);
    };
  }, [user]);

  // 4️⃣ Add bookmark
  const addBookmark = async () => {
    if (!user || !title || !url) return;
    await supabase.from("bookmarks").insert([{ title, url, user_id: user.id }]);
    setTitle("");
    setUrl("");
    // No need to fetch manually; subscription handles it
  };

  // 5️⃣ Delete bookmark
  const deleteBookmark = async (id: string) => {
    await supabase.from("bookmarks").delete().eq("id", id);
  };

  // 6️⃣ Login / Logout
  const loginWithGoogle = async () => await supabase.auth.signInWithOAuth({ provider: "google" });
  const logout = async () => await supabase.auth.signOut();

  // 7️⃣ If user is not logged in
  if (!user)
    return (
      <div className="flex items-center justify-center h-screen">
        <button
          onClick={loginWithGoogle}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Login with Google
        </button>
      </div>
    );

  // 8️⃣ Render bookmarks
  return (
    <div className="p-5 max-w-xl mx-auto">
      <div className="flex justify-between items-center mb-5">
        <h1 className="text-2xl font-bold">Your Bookmarks</h1>
        <button
          onClick={logout}
          className="bg-red-500 text-white px-2 py-1 rounded"
        >
          Logout
        </button>
      </div>

      <div className="flex gap-2 mb-5">
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="border p-2 flex-1 rounded"
        />
        <input
          placeholder="URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="border p-2 flex-1 rounded"
        />
        <button
          onClick={addBookmark}
          className="bg-green-500 text-white px-3 rounded"
        >
          Add
        </button>
      </div>

      <ul>
        {bookmarks.map((b) => (
          <li key={b.id} className="flex justify-between mb-2">
            <a href={b.url} target="_blank" className="text-blue-600">{b.title}</a>
            <button
              onClick={() => deleteBookmark(b.id)}
              className="text-red-500"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}





