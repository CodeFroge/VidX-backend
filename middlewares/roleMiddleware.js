/**
 * Advanced Role Middleware — RBAC with optional permissions
 * 
 * Usage:
 *   authorizeRole('admin')
 *   authorizeRole('creator', 'editor')
 *   authorizeRoleWithPermission('creator', ['edit-video', 'delete-comment'])
 */

export const authorizeRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access Denied: Requires role [${allowedRoles.join(', ')}]`,
      });
    }
    next();
  };
};

// Fine-grained permission-based access control
export const authorizeRoleWithPermission = (role, requiredPermissions = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized user' });
    }

    if (req.user.role !== role) {
      return res.status(403).json({ success: false, message: `Access denied for role: ${req.user.role}` });
    }

    const userPermissions = req.user.permissions || []; // e.g., ['upload-video', 'edit-comment']

    const hasAllPermissions = requiredPermissions.every((perm) =>
      userPermissions.includes(perm)
    );

    if (!hasAllPermissions) {
      return res.status(403).json({
        success: false,
        message: `Missing permissions: [${requiredPermissions.join(', ')}]`,
      });
    }

    next();
  };
};
