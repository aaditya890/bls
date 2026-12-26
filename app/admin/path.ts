// Where the panel is served. The routes sit in the folder of the same name in
// app/ and its artwork in public/, and next.config.mjs repeats the path for the
// panel's headers, so an address change moves all of them together. Nothing
// public may link to it or name it.
export const adminPath = "/bliss-admin-00";
