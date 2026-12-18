
import express from "express";
import { register,login,refresh,   logout,} from "../controllers/authController.js";
import { protect ,  authorizeRoles,} from "../middleware/authMiddleware.js";
const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", protect, (req, res) => {
  
  return res.status(200).json({
    success: true,
    user: req.user,
  });
});
router.get(
  "/host-test",
  protect,
  authorizeRoles("Host", "Admin"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Host access granted.",
      user: req.user,
    });
  }
);
export default router;
