const express = require("express");

const router = express.Router();
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");

// Old emails can still request this URL. Serve an inert image without reading
// or updating any recipient record. New emails contain no tracking pixel.
router.get("/open/:eventId.gif", (_req, res) => {
  res.set({
    "Content-Type": "image/gif",
    "Content-Length": String(PIXEL.length),
    "Cache-Control": "no-store",
  });
  return res.status(200).end(PIXEL);
});

module.exports = router;
