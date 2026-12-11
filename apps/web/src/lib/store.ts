export interface SavedContact {
  address: string;
  name: string;
  lastPaidAt?: string;
}

export interface RecentCheck {
  id: string;
  at: string;
  verdict: "pass" | "caution" | "block";
  recipient: string;
  recipientName?: string;
  summary: string;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function loadContacts(): SavedContact[] {
  return read<SavedContact[]>("safesend-contacts", []);
}

export function saveContact(contact: SavedContact): SavedContact[] {
  const list = loadContacts().filter((c) => c.address !== contact.address);
  list.unshift(contact);
  write("safesend-contacts", list);
  return list;
}

export function removeContact(address: string): SavedContact[] {
  const list = loadContacts().filter((c) => c.address !== address);
  write("safesend-contacts", list);
  return list;
}

export function loadRecentChecks(): RecentCheck[] {
  return read<RecentCheck[]>("safesend-recent-checks", []);
}

export function addRecentCheck(check: RecentCheck): RecentCheck[] {
  const list = [check, ...loadRecentChecks()].slice(0, 6);
  write("safesend-recent-checks", list);
  return list;
}

export function loadHiddenTokens(): string[] {
  return read<string[]>("safesend-hidden-tokens", []);
}

export function hideToken(mint: string): string[] {
  const list = [...new Set([...loadHiddenTokens(), mint])];
  write("safesend-hidden-tokens", list);
  return list;
}

export function loadBlocklist(): string[] {
  return read<string[]>("safesend-blocklist", []);
}

export function reportAddress(address: string): string[] {
  const list = [...new Set([...loadBlocklist(), address])];
  write("safesend-blocklist", list);
  return list;
}
