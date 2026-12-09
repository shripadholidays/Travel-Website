import type { Permission, User } from "@/types";

// Mirrors server/src/config/permissions.js. The server sends each user's permissions and
// enforces them; this copy is only the fallback for menus before the profile has loaded.
const ROLE_PERMISSIONS: Record<User["role"], Permission[]> = {
    user: [],
    moderator: ["articles.review"],
    support: ["dashboard.view", "bookings.manage", "community.manage"],
    editor: ["dashboard.view", "catalog.manage", "content.manage", "articles.review"],
    manager: [
        "dashboard.view", "catalog.manage", "content.manage", "bookings.manage", "finance.view",
        "marketing.manage", "community.manage", "articles.review", "activity.view",
    ],
    admin: [
        "dashboard.view", "catalog.manage", "content.manage", "bookings.manage", "finance.view",
        "marketing.manage", "community.manage", "articles.review", "users.manage", "settings.manage", "activity.view",
    ],
};

export const ROLE_LABELS: Record<User["role"], string> = {
    user: "Traveller",
    moderator: "Article moderator",
    support: "Customer support",
    editor: "Catalog editor",
    manager: "Manager",
    admin: "Administrator",
};

type Who = Pick<User, "role" | "permissions"> | null | undefined;

export function permissionsOf(user: Who): Permission[] {
    if (!user) return [];
    return user.permissions ?? ROLE_PERMISSIONS[user.role] ?? [];
}

export const hasPermission = (user: Who, permission: Permission) => permissionsOf(user).includes(permission);

/** Anyone who has something to do in the admin area. */
export const isStaff = (user: Who) => permissionsOf(user).length > 0;

export const roleLabel = (user: Pick<User, "role" | "roleLabel"> | null | undefined) =>
    user ? user.roleLabel ?? ROLE_LABELS[user.role] ?? user.role : "";

// Which permission opens each admin page (longest match wins, so /admin/tours/new uses /admin/tours)
const PATH_PERMISSIONS: [string, Permission[]][] = [
    ["/office-bsbk03k/dashboard", ["dashboard.view"]],
    ["/office-bsbk03k/tours", ["catalog.manage"]],
    ["/office-bsbk03k/destinations", ["catalog.manage"]],
    ["/office-bsbk03k/collections", ["catalog.manage"]],
    ["/office-bsbk03k/homepage", ["content.manage"]],
    ["/office-bsbk03k/about", ["content.manage"]],
    ["/office-bsbk03k/faq", ["content.manage"]],
    ["/office-bsbk03k/content", ["content.manage"]],
    ["/office-bsbk03k/bookings", ["bookings.manage"]],
    ["/office-bsbk03k/custom-trips", ["bookings.manage", "catalog.manage"]],
    ["/office-bsbk03k/travel-orders", ["bookings.manage"]],
    ["/office-bsbk03k/payments", ["finance.view"]],
    ["/office-bsbk03k/coupons", ["marketing.manage"]],
    ["/office-bsbk03k/subscribers", ["marketing.manage"]],
    ["/office-bsbk03k/reviews", ["community.manage"]],
    ["/office-bsbk03k/inquiries", ["community.manage"]],
    ["/office-bsbk03k/blog", ["articles.review"]],
    ["/office-bsbk03k/write-article", ["articles.review"]],
    ["/office-bsbk03k/users", ["users.manage"]],
    ["/office-bsbk03k/settings", ["settings.manage"]],
    ["/office-bsbk03k/activity", ["activity.view"]],
];

export function canOpenAdminPath(user: Who, path: string) {
    const match = PATH_PERMISSIONS
        .filter(([p]) => path === p || path.startsWith(`${p}/`))
        .sort((a, b) => b[0].length - a[0].length)[0];
    if (!match) return isStaff(user);
    return match[1].some((p) => hasPermission(user, p));
}

/** Where a staff member lands in the admin area. */
export function adminHome(user: Who) {
    if (hasPermission(user, "dashboard.view")) return "/office-bsbk03k/dashboard";
    const first = PATH_PERMISSIONS.find(([path]) => canOpenAdminPath(user, path));
    return first ? first[0] : "/dashboard";
}
