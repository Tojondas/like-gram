// Natural community companions that keep the feed & chat lively.
export const BOT_USER_IDS = [101, 102, 103];

export const BOT_PROFILES = [
  {
    user_id: 101,
    first_name: "Riya",
    last_name: "Das",
    email: "riya@likegram.app",
    phone: "9830011223",
    dob: "2001-03-14",
    gender: "female",
    role: "user",
    status: "active",
    is_bot: true,
    bio: "Coffee lover, weekend photographer & music addict.",
    profile_pic:
      "https://ui-avatars.com/api/?name=Riya+Das&background=dbeafe&color=1d4ed8&bold=true&size=128",
    profile_completed: true,
  },
  {
    user_id: 102,
    first_name: "Arjun",
    last_name: "Sen",
    email: "arjun@likegram.app",
    phone: "9830044556",
    dob: "1999-11-08",
    gender: "male",
    role: "user",
    status: "active",
    is_bot: true,
    bio: "Tech & cricket. Always up for a good chat.",
    profile_pic:
      "https://ui-avatars.com/api/?name=Arjun+Sen&background=e0f2fe&color=0369a1&bold=true&size=128",
    profile_completed: true,
  },
  {
    user_id: 103,
    first_name: "Neha",
    last_name: "Roy",
    email: "neha@likegram.app",
    phone: "9830077889",
    dob: "2002-07-22",
    gender: "female",
    role: "user",
    status: "active",
    is_bot: true,
    bio: "Traveler & foodie sharing daily moments.",
    profile_pic:
      "https://ui-avatars.com/api/?name=Neha+Roy&background=eff6ff&color=1e40af&bold=true&size=128",
    profile_completed: true,
  },
];

export function isBotUser(userId) {
  return BOT_USER_IDS.includes(Number(userId));
}

export function generateBotComment(postText = "", hasImage = false) {
  const lower = postText.toLowerCase();
  if (hasImage && !lower) {
    const photoReplies = [
      "Awesome click! Looks super clean.",
      "Love this photo!",
      "Great shot, thanks for sharing!",
    ];
    return photoReplies[Math.floor(Math.random() * photoReplies.length)];
  }
  if (lower.includes("morning") || lower.includes("hello") || lower.includes("hi")) {
    return "Hey! Hope you're having a great day!";
  }
  if (lower.includes("photo") || lower.includes("pic") || hasImage) {
    return "Really nice picture! Keep sharing more.";
  }
  if (lower.includes("food") || lower.includes("coffee") || lower.includes("tea")) {
    return "That sounds delicious right now!";
  }
  const general = [
    "Totally agree with this!",
    "Nice post! Glad to see you active here.",
    "This is awesome, thanks for sharing!",
    "Great update!",
  ];
  return general[Math.floor(Math.random() * general.length)];
}

export function generateBotChatReply(userMessage = "", botName = "Riya") {
  const lower = userMessage.toLowerCase().trim();
  if (!lower) return "Hey! What's up?";

  if (/^(hi|hello|hey|hii|hlw|yo)\b/.test(lower)) {
    return `Hey! How's your day going?`;
  }
  if (lower.includes("how are you") || lower.includes("kemon acho") || lower.includes("ki khobor")) {
    return "I'm doing great! Just hanging out on Like Gram. What about you?";
  }
  if (lower.includes("name")) {
    return `I'm ${botName}! Nice to chat with you here.`;
  }
  if (lower.includes("help")) {
    return "Sure! You can post photos in the feed, add friends, and message anyone privately here.";
  }
  if (lower.includes("bye") || lower.includes("good night") || lower.includes("gn")) {
    return "Talk to you soon! Take care.";
  }
  if (lower.includes("?")) {
    return "Good question! Honestly I think it depends, what do you feel about it?";
  }

  const replies = [
    "Haha true! Tell me more about that.",
    "That sounds really cool!",
    "Nice! I was just thinking about something similar.",
    "Got it! How's everything else going today?",
    "Awesome, glad you shared that with me!",
  ];
  return replies[Math.floor(Math.random() * replies.length)];
}
