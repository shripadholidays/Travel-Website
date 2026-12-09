import { describe, expect, it } from "vitest";
import { adminHome, canOpenAdminPath, hasPermission, isStaff } from "./admin-access";

describe("admin access", () => {
    it("opens each page only for the roles that work on it", () => {
        const editor = { role: "editor" as const };
        expect(canOpenAdminPath(editor, "/office-bsbk03k/tours/new")).toBe(true);
        expect(canOpenAdminPath(editor, "/office-bsbk03k/tours/abc/edit")).toBe(true);
        expect(canOpenAdminPath(editor, "/office-bsbk03k/bookings")).toBe(false);
        expect(canOpenAdminPath(editor, "/office-bsbk03k/users")).toBe(false);
        expect(canOpenAdminPath({ role: "support" }, "/office-bsbk03k/bookings")).toBe(true);
        expect(canOpenAdminPath({ role: "moderator" }, "/office-bsbk03k/write-article")).toBe(true);
        expect(canOpenAdminPath({ role: "moderator" }, "/office-bsbk03k/dashboard")).toBe(false);
    });

    it("prefers the permissions the server sent", () => {
        const user = { role: "user" as const, permissions: ["catalog.manage" as const] };
        expect(hasPermission(user, "catalog.manage")).toBe(true);
        expect(isStaff({ role: "user" })).toBe(false);
    });

    it("lands staff on a page they can open", () => {
        expect(adminHome({ role: "admin" })).toBe("/office-bsbk03k/dashboard");
        expect(adminHome({ role: "moderator" })).toBe("/office-bsbk03k/blog");
        expect(adminHome({ role: "user" })).toBe("/dashboard");
    });
});
