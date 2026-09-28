/**
 * Administración is its own page (admin/index.html), so the host can put a password on /admin/.
 * Links to it are full page loads: the public site's code never contains the admin tools.
 * The one-file preview (hash routing) keeps Admin inside the same page.
 */
export const HASH_ROUTING = !!import.meta.env.VITE_HASH_ROUTER
export const ADMIN_HREF = HASH_ROUTING ? "#/admin" : "/admin/"
