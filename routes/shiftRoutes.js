const express = require("express");
const router = express.Router();
const shiftController = require("../controllers/shiftController");
const { isAuthenticated, authorizeRole } = require("../middleware/auth");

router.use(isAuthenticated, authorizeRole("admin", "technician"));
router.get("/", shiftController.list);
router.post("/", authorizeRole("admin"), shiftController.create);
router.put("/:id", authorizeRole("admin"), shiftController.update);
router.delete("/:id", authorizeRole("admin"), shiftController.remove);

module.exports = router;
