export function getUserDisplayName(name: string, role: string): string {
  if (role === "admin" && name.trim().toLowerCase() === "advait administrator") {
    return "Aditya B. Ray";
  }

  return name;
}
