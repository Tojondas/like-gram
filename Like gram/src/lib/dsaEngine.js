// ============================================================
// Like Gram — DSA Engine (Trie Search + Social Graph BFS + Feed Ranking)
// ============================================================

/**
 * 1. Trie (Prefix Tree) for fast O(L) prefix search across users and post keywords.
 */
class TrieNode {
  constructor() {
    this.children = Object.create(null);
    this.ids = new Set();
  }
}

export class SearchTrie {
  constructor() {
    this.root = new TrieNode();
  }

  insert(text, itemId) {
    if (!text) return;
    const words = String(text).toLowerCase().split(/\s+/).filter(Boolean);
    for (const word of words) {
      let node = this.root;
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        if (!node.children[ch]) {
          node.children[ch] = new TrieNode();
        }
        node = node.children[ch];
        node.ids.add(itemId);
      }
    }
  }

  searchPrefix(prefix) {
    const clean = String(prefix || "").toLowerCase().trim();
    if (!clean) return null;
    const tokens = clean.split(/\s+/).filter(Boolean);
    let intersection = null;

    for (const token of tokens) {
      let node = this.root;
      for (let i = 0; i < token.length; i++) {
        node = node.children[token[i]];
        if (!node) return new Set();
      }
      if (intersection === null) {
        intersection = new Set(node.ids);
      } else {
        intersection = new Set([...intersection].filter((id) => node.ids.has(id)));
      }
    }
    return intersection || new Set();
  }
}

/**
 * 2. Social Graph (Adjacency List + BFS) for Mutual Friends & Recommendations.
 */
export class SocialGraph {
  constructor() {
    this.adj = new Map();
  }

  addEdge(u, v) {
    if (!this.adj.has(u)) this.adj.set(u, new Set());
    if (!this.adj.has(v)) this.adj.set(v, new Set());
    this.adj.get(u).add(v);
    this.adj.get(v).add(u);
  }

  getMutualFriendsCount(u, v) {
    const friendsU = this.adj.get(u);
    const friendsV = this.adj.get(v);
    if (!friendsU || !friendsV) return 0;
    let count = 0;
    for (const f of friendsU) {
      if (friendsV.has(f)) count++;
    }
    return count;
  }

  // BFS to find 2nd-degree friend recommendations sorted by mutual count
  recommendFriends(userId) {
    const direct = this.adj.get(userId) || new Set();
    const scores = new Map();
    const queue = [...direct];
    const visited = new Set([userId, ...direct]);

    while (queue.length > 0) {
      const friend = queue.shift();
      const neighbors = this.adj.get(friend) || new Set();
      for (const candidate of neighbors) {
        if (!visited.has(candidate)) {
          scores.set(candidate, (scores.get(candidate) || 0) + 1);
        }
      }
    }
    return scores;
  }
}

/**
 * 3. Feed Ranking Score (Recency + Engagement).
 */
export function rankFeedPosts(posts) {
  const now = Date.now();
  return [...posts].sort((a, b) => {
    const ageHoursA = Math.max(1, (now - new Date(a.created_at).getTime()) / 3600000);
    const ageHoursB = Math.max(1, (now - new Date(b.created_at).getTime()) / 3600000);
    const scoreA = (10 + (a.likes || 0) * 2 + (a.comments || 0) * 3) / Math.pow(ageHoursA, 0.4);
    const scoreB = (10 + (b.likes || 0) * 2 + (b.comments || 0) * 3) / Math.pow(ageHoursB, 0.4);
    return scoreB - scoreA;
  });
}
