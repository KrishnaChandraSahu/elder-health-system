const normalizeRole = (role = "") =>
  role
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

const permitRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ message: "Unauthorized. User not found." });
    }

    const userRole = normalizeRole(req.user.role);
    const normalizedAllowedRoles = allowedRoles.map((r) => normalizeRole(r));

    if (!normalizedAllowedRoles.includes(userRole)) {
      return res
        .status(403)
        .json({ message: "Forbidden. Insufficient permissions." });
    }

    next();
  };
};

export default permitRoles;
