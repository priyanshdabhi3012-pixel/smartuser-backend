import express from "express";
import {
  registerUser,
  authUser,
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
  forgotPassword,
  resetPassword,
  deleteAccount,
  deactivateAccount,
  requestReactivation,
  reactivateAccountWithToken,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";
import multer from "multer";
import path from "path";

const router = express.Router();

// Multer setup
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, "public/uploads/avatars");
  },
  filename(req, file, cb) {
    cb(null, `${Date.now()}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  fileFilter(req, file, cb) {
    if (!file.mimetype.startsWith("image/"))
      return cb(new Error("Only image files allowed"), false);
    cb(null, true);
  },
});

// Public
router.post("/", registerUser);
router.post("/login", authUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/request-reactivation", requestReactivation);
router.post("/reactivate", reactivateAccountWithToken);

// Private
router.route("/profile")
  .get(protect, getProfile)
  .put(protect, updateProfile)
  .delete(protect, deleteAccount);

router.put("/profile/avatar", protect, upload.single("avatar"), uploadAvatar);
router.put("/password", protect, changePassword);
router.put("/deactivate", protect, deactivateAccount);

export default router;
