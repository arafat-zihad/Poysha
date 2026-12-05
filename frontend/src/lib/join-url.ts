export function joinUrl(username = "") {
  const user = username.trim().toLowerCase();
  return user ? `/join?${new URLSearchParams({ user })}` : "/join";
}
